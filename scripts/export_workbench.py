"""Refresh static Pages inputs from the Python reference."""

import hashlib, json, sys
from pathlib import Path
import pandas as pd
import numpy as np
from importlib.metadata import version

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from benchmark import DESIGNS
from hydromap import (
    load_data,
    quality_flags,
    sites,
    evaluate,
    bootstrap_spread,
    synthetic,
)
from physics import experiment, two_layer, invert_two_layer


def main(out=ROOT / "docs/data"):
    out.mkdir(exist_ok=True, parents=True)

    def put(name, obj):
        (out / (name + ".json")).write_text(
            json.dumps(obj, indent=2, allow_nan=False) + "\n"
        )

    src = ROOT / "data/ondo_table1.csv"
    d = load_data(src)
    d["flags"] = quality_flags(d)
    s = sites(d)
    s["records"] = (
        d.groupby(["easting_m", "northing_m"]).id.apply(lambda x: sorted(x)).tolist()
    )
    s["bootstrap_sd_ls"] = bootstrap_spread(s)
    put("records", d.to_dict("records"))
    put("sites", s.to_dict("records"))
    designs = {}
    rows = []
    for name, scheme, km, buffer in DESIGNS:
        scores, pred, folds = evaluate(s, scheme, km, buffer, members=True)
        for f in folds:
            number = f["fold"]
            for i in f["test"]:
                for model in pred:
                    rows.append(
                        [
                            name,
                            number,
                            s.site_id[i],
                            model,
                            s.yield_ls[i],
                            pred[model][i],
                        ]
                    )
            for key in ["train", "test", "excluded"]:
                f[key] = s.site_id.iloc[f[key]].tolist()
        designs[name] = dict(
            width_km=km if scheme == "spatial" else None,
            buffer_km=buffer,
            metrics=scores,
            folds=folds,
        )
    put("splits", designs)
    pd.DataFrame(
        rows, columns="scheme fold site_id model observed_ls predicted_ls".split()
    ).to_csv(out / "predictions.csv", index=False)
    a, obs, truth, fit, rms, T, H, u, v = experiment()
    pd.DataFrame(
        dict(
            spacing_m=a,
            observed_ohmm=obs,
            true_ohmm=two_layer(a, *truth),
            fit_ohmm=two_layer(a, *fit),
        )
    ).to_csv(out / "sounding.csv", index=False)
    j, i = np.indices(T.shape)
    pd.DataFrame(
        dict(
            x_m=(i.ravel() + 0.5) * 2.5,
            y_m=(j.ravel() + 0.5) * 2.5,
            T_m2_day=T.ravel(),
            head_m=H.ravel(),
        )
    ).to_csv(out / "flow.csv", index=False)
    fields = synthetic()
    put(
        "physics",
        dict(
            classification="Synthetic",
            truth=truth.tolist(),
            fit=fit.tolist(),
            rms=rms,
            diagnostics=invert_two_layer(a, obs, diagnostics=True)[2],
            uniform=u,
            heterogeneous=v,
            grid=[80, 40],
            cell_m=2.5,
            field_samples=[
                dict(
                    i=i,
                    j=j,
                    **{k: float(z[j, i]) for k, z in fields.items() if k != "noise"},
                )
                for i, j in [(0, 0), (38, 40), (50, 17), (69, 69)]
            ],
        ),
    )
    put(
        "manifest",
        dict(
            schema=1,
            source="Elemile et al. (2020), Table 1 · Water Corporation of Ondo State",
            doi="10.1088/1755-1315/445/1/012022",
            license="CC BY 3.0",
            changes="Transcribed, flagged, coincident sites averaged",
            coordinates="Reported metres, CRS unconfirmed",
            quantity="Pumping-test discharge (L/s)",
            records=len(d),
            sites=len(s),
            predictions=len(rows),
            seeds=dict(random=42, forest=7, bootstrap=9, sounding=12),
            versions={
                k: version(k) for k in ["numpy", "pandas", "scipy", "scikit-learn"]
            },
            sha256={
                f.name: hashlib.sha256(f.read_bytes()).hexdigest()
                for f in [
                    src,
                    ROOT / "hydromap.py",
                    ROOT / "physics.py",
                    ROOT / "benchmark.py",
                    Path(__file__),
                    *sorted(out.glob("*.csv")),
                    *sorted(f for f in out.glob("*.json") if f.name != "manifest.json"),
                ]
            },
        ),
    )


if __name__ == "__main__":
    main()
