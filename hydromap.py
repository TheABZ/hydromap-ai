"""HydroMap AI: small-sample spatial regression and a separate synthetic physics experiment.
All observed results are secondary published pumping-test yields, not sustainable yield.
"""

from pathlib import Path
import numpy as np
import pandas as pd
from scipy.spatial.distance import cdist
from sklearn.base import clone
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler, OneHotEncoder
from sklearn.linear_model import Ridge
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import KFold, GroupKFold
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score

FEATURES = ["elevation_m", "geology"]
XY = ["easting_m", "northing_m"]


def bounded_count(n, low, high, label):
    if type(n) is bool or not isinstance(n, (int, np.integer)) or not low <= n <= high:
        raise ValueError(f"{label} must be an integer from {low} to {high}")


def checked(value):
    if not np.isfinite(value).all():
        raise ValueError("Nonfinite calculation")
    return value


def paired(a, b):
    if (
        not a.size
        or not b.size
        or max(a.ndim, b.ndim) > 1
        or (a.ndim and b.ndim and a.shape != b.shape)
    ):
        raise ValueError("Expected matching vectors or scalars")


def wenner(a, R):
    a, R = np.asarray(a, float), np.asarray(R, float)
    if (
        np.any(~np.isfinite(a))
        or np.any(~np.isfinite(R))
        or np.any(a <= 0)
        or np.any(R <= 0)
    ):
        raise ValueError("Positive finite spacing and resistance required")
    paired(a, R)
    return checked(2 * np.pi * a * R)


def dar_zarrouk(h, rho):
    h, rho = np.asarray(h, float), np.asarray(rho, float)
    if (
        h.shape != rho.shape
        or h.size == 0
        or np.any(~np.isfinite(h))
        or np.any(~np.isfinite(rho))
        or np.any(h <= 0)
        or np.any(rho <= 0)
    ):
        raise ValueError("Positive paired layers required")
    paired(h, rho)
    return float(checked(np.sum(h / rho))), float(checked(np.sum(h * rho)))


def specific_capacity(q_ls, drawdown_m):
    q, s = np.asarray(q_ls, float), np.asarray(drawdown_m, float)
    if (
        np.any(~np.isfinite(q))
        or np.any(~np.isfinite(s))
        or np.any(q < 0)
        or np.any(s <= 0)
    ):
        raise ValueError("Invalid discharge/drawdown")
    paired(q, s)
    return checked(86.4 * q / s)


def load_data(path=Path(__file__).resolve().parent / "data/ondo_table1.csv"):
    """Read the bundled table or an explicit local table in the same units."""

    if not hasattr(path, "read"):
        path = Path(path)
        if not path.is_file() or path.stat().st_size > 2000000:
            raise ValueError("Expected a local CSV up to 2 MB")
    d = pd.read_csv(path, nrows=2001, compression=None)
    cols = XY + [
        "elevation_m",
        "yield_ls",
        "drawdown_m",
        "total_depth_m",
        "installation_depth_m",
        "static_water_level_m",
        "screen_length_m",
    ]
    missing = set(cols + ["id", "geology"]) - set(d.columns)
    if missing:
        raise ValueError(f"Missing columns {sorted(missing)}")
    if not 1 <= len(d) <= 2000:
        raise ValueError("Expected 1–2000 records")
    for key in ("id", "geology"):
        if d[key].isna().any() or d[key].astype(str).str.strip().eq("").any():
            raise ValueError(f"Missing {key}")
    if d.id.astype(str).str.strip().duplicated().any():
        raise ValueError("Duplicate IDs")
    d.geology = d.geology.astype(str).str.strip()
    d[cols] = d[cols].apply(pd.to_numeric, errors="raise")
    if (
        not np.isfinite(d[cols]).all().all()
        or (d[["yield_ls", "drawdown_m"]] <= 0).any().any()
    ):
        raise ValueError("Invalid measurements")
    return d


def quality_flags(d):
    flags = [[] for _ in range(len(d))]
    xy = d[XY].to_numpy(float)
    for i, row in enumerate(d.itertuples()):
        if row.screen_length_m > row.total_depth_m:
            flags[i].append("Screen exceeds total depth")
        for j in np.flatnonzero(np.linalg.norm(xy - xy[i], axis=1) < 20):
            gap = abs(d.elevation_m.iloc[j] - row.elevation_m)
            if gap > 50:
                flags[i].append(
                    f"{gap:g} m elevation gap over {np.linalg.norm(xy[i] - xy[j]):.1f} m with record {d.id.iloc[j]}"
                )
    return flags


def sites(d):
    """Collapse coincident coordinates; conflicting geology becomes unknown/mixed, not silently resolved."""
    out = d.groupby(XY, as_index=False).agg(
        elevation_m=("elevation_m", "mean"),
        yield_ls=("yield_ls", "mean"),
        geology=(
            "geology",
            lambda v: v.iloc[0] if v.notna().all() and v.nunique() == 1 else "MIXED",
        ),
        n_records=("id", "size"),
    )

    out["site_id"] = ["S" + str(i) for i in d.groupby(XY).id.min()]
    return out


def blocks(d, km=15):
    if not np.isfinite(km) or not 0 < km <= 1e6:
        raise ValueError("Positive block size")
    a = checked(np.floor(d[XY].to_numpy(float) / (1000 * km)))
    if (abs(a) >= 2**53).any():
        raise ValueError("Block index out of range")
    a = a.astype(int)
    return np.array([str(x) + ":" + str(y) for x, y in a])


def idw(train_xy, train_y, test_xy, power=2):
    train, test, y = [np.asarray(x, float) for x in (train_xy, test_xy, train_y)]
    for arr in (train, test):
        if (
            arr.ndim != 2
            or arr.shape[1] != 2
            or not len(arr)
            or not np.isfinite(arr).all()
        ):
            raise ValueError("Expected finite XY pairs")
    if (
        y.shape != (len(train),)
        or not np.isfinite(y).all()
        or not np.isfinite(power)
        or power <= 0
        or len(train) * len(test) > 4000000
    ):
        raise ValueError("Invalid IDW inputs")
    d = checked(cdist(test, train))
    out = []
    for row in d:
        if (row == 0).any():
            out.append(y[row == 0].mean())
        else:
            w = (row / row.min()) ** (-power)
            out.append(np.dot(w, y) / w.sum())
    return np.asarray(out)


def models():
    prep = ColumnTransformer(
        [
            ("numeric", StandardScaler(), ["elevation_m"]),
            ("geo", OneHotEncoder(handle_unknown="ignore"), ["geology"]),
        ]
    )
    return {
        "ridge": make_pipeline(clone(prep), Ridge(alpha=2)),
        "forest": make_pipeline(
            clone(prep),
            RandomForestRegressor(
                n_estimators=150,
                min_samples_leaf=3,
                max_features=1.0,
                random_state=7,
                n_jobs=1,
            ),
        ),
    }


def score(y, p):
    y, p = np.asarray(y, float), np.asarray(p, float)
    if y.ndim != 1 or not y.size or y.shape != p.shape:
        raise ValueError("Expected matched vectors")
    return {
        "mae_ls": float(mean_absolute_error(y, p)),
        "rmse_ls": float(np.sqrt(mean_squared_error(y, p))),
        "r2": None if np.all(y == y[0]) else float(r2_score(y, p)),
        "bias_ls": float(np.mean(p - y)),
    }


def evaluate(d, scheme="spatial", km=15, buffer_km=0, *, members=False):
    """Out-of-fold predictions; pre-drilling covariates only. Fit preprocessing within each fold."""
    if not np.isfinite(buffer_km) or not 0 <= buffer_km <= 1e6:
        raise ValueError("Expected finite nonnegative buffer")
    if d.duplicated(XY).any():
        raise ValueError("Aggregate duplicate coordinates before splitting")
    if not 5 <= len(d) <= 2000:
        raise ValueError("Expected 5–2000 sites")
    y = d.yield_ls.to_numpy()
    xy = d[XY].to_numpy()
    groups = blocks(d, km)
    if scheme == "spatial":
        if len(set(groups)) < 2:
            raise ValueError("Spatial validation needs at least two blocks")
        splitter = GroupKFold(n_splits=min(5, len(np.unique(groups))))
        splits = splitter.split(d, y, groups)
    elif scheme == "random":
        splits = KFold(5, shuffle=True, random_state=42).split(d)
    else:
        raise ValueError("Unknown validation scheme")
    pred = {k: np.full(len(d), np.nan) for k in ["mean", "idw", "ridge", "forest"]}
    folds = []
    for k, (tr, te) in enumerate(splits):
        if buffer_km > 0:
            tr = tr[cdist(xy[tr], xy[te]).min(axis=1) >= buffer_km * 1000]
        if len(tr) < 3:
            raise ValueError("Too few training sites after buffering")
        pred["mean"][te] = y[tr].mean()
        pred["idw"][te] = idw(xy[tr], y[tr], xy[te])
        for name, model in models().items():
            model.fit(d.iloc[tr][FEATURES], y[tr])
            pred[name][te] = model.predict(d.iloc[te][FEATURES])
        folds.append(
            {
                "fold": k + 1,
                "train_n": len(tr),
                "test_n": len(te),
                "nearest_train_km": float(cdist(xy[tr], xy[te]).min() / 1000),
                "train_groups": sorted(set(groups[tr])),
                "test_groups": sorted(set(groups[te])),
            }
        )
        if members:
            folds[-1].update(
                train=tr.tolist(),
                test=te.tolist(),
                excluded=sorted(set(range(len(d))) - set(tr.tolist() + te.tolist())),
            )
    return {name: score(y, p) for name, p in pred.items()}, pd.DataFrame(pred), folds


def bootstrap_spread(d, n=80, seed=9):
    """Site-bootstrap ridge spread at sampled covariates; not calibrated prediction intervals."""
    bounded_count(n, 2, 10000, "Bootstrap replicates")
    rng = np.random.default_rng(seed)
    p = []
    for _ in range(n):
        i = rng.integers(0, len(d), len(d))
        m = models()["ridge"]
        m.fit(d.iloc[i][FEATURES], d.yield_ls.iloc[i])
        p.append(m.predict(d[FEATURES]))
    return np.std(p, axis=0, ddof=1)


def synthetic(n=70, seed=11):
    """Conceptual basement landscape, arbitrary 0..1 coordinates; no real geographic meaning.
    Clay and saturation both lower electrical resistivity; clay reduces permeability.
    """
    bounded_count(n, 5, 512, "Grid size")
    rng = np.random.default_rng(seed)
    x, y = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n))
    fracture = np.exp(-(((x - 0.2 - 0.6 * y) / 0.085) ** 2))
    clay = np.exp(-((x - 0.72) ** 2 + (y - 0.25) ** 2) / 0.025)
    h = 5 + 23 * np.exp(-((x - 0.5) ** 2 + (y - 0.55) ** 2) / 0.12) + 3 * fracture
    sat = np.clip(0.25 + 0.48 * fracture + 0.12 * np.cos(2 * np.pi * y), 0.08, 0.95)
    rho = 600 / (1 + 7 * sat + 12 * clay)
    k = 0.1 + 4 * fracture * (1 - 0.9 * clay)
    T = k * h * sat
    # Synthetic proxy only: independent noise, not observed yield and no claim of prediction.
    apparent_index = 1 / (1 + rho / 100)
    return dict(
        x=x,
        y=y,
        fracture=fracture,
        clay=clay,
        thickness_m=h,
        saturation=sat,
        resistivity_ohmm=rho,
        transmissivity_proxy=T,
        conductive_index=apparent_index,
        noise=rng.normal(0, 0.03, x.shape),
    )
