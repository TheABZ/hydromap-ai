"""Reproduce observed-site diagnostics and explicitly separate synthetic physics figures."""

from pathlib import Path
import json
import numpy as np
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from hydromap import (
    load_data,
    sites,
    bootstrap_spread,
    specific_capacity,
    evaluate,
    synthetic,
)


DESIGNS = [
    ("random", "random", 15, 0),
    ("spatial_10km", "spatial", 10, 0),
    ("spatial_15km", "spatial", 15, 0),
    ("spatial_20km", "spatial", 20, 0),
    ("spatial_15km_buffer2", "spatial", 15, 2),
]


def main():
    out = Path("results")
    out.mkdir(exist_ok=True)
    d = load_data()
    s = sites(d)
    s["bootstrap_sd_ls"] = bootstrap_spread(s)
    summary = {
        "source": "Elemile et al. (2020), Table 1, DOI 10.1088/1755-1315/445/1/012022",
        "records": len(d),
        "unique_sites": len(s),
        "duplicate_coordinates": int((s.n_records > 1).sum()),
        "yield_min_ls": float(d.yield_ls.min()),
        "yield_max_ls": float(d.yield_ls.max()),
        "yield_mean_ls": float(d.yield_ls.mean()),
        "specific_capacity_m3_day_per_m": {
            "min": float(specific_capacity(d.yield_ls, d.drawdown_m).min()),
            "max": float(specific_capacity(d.yield_ls, d.drawdown_m).max()),
        },
        "validation": {},
        "uncertainty_note": "Bootstrap ridge spread, not calibrated interval or spatial confidence map.",
    }
    allpred = {}
    for tag, scheme, km, buf in DESIGNS:
        metrics, p, folds = evaluate(s, scheme, km, buf, members=True)
        ids = {i: f["fold"] for f in folds for i in f["test"]}
        for f in folds:
            for key in ("train", "test", "excluded"):
                f[key] = s.site_id.iloc[f[key]].tolist()
        summary["validation"][tag] = {"metrics": metrics, "folds": folds}
        allpred[tag] = p
        p.assign(
            site_id=s.site_id,
            fold=[ids[i] for i in range(len(s))],
            observed=s.yield_ls,
            easting_m=s.easting_m,
            northing_m=s.northing_m,
        ).to_csv(out / (tag + "_oof.csv"), index=False)
    summary["bootstrap_sd_ls"] = {
        "min": float(s.bootstrap_sd_ls.min()),
        "median": float(s.bootstrap_sd_ls.median()),
        "max": float(s.bootstrap_sd_ls.max()),
    }
    s.to_csv(out / "sites.csv", index=False)
    (out / "metrics.json").write_text(
        json.dumps(summary, allow_nan=False, indent=2) + "\n"
    )
    fig, ax = plt.subplots(2, 2, figsize=(11, 8), layout="constrained")
    im = ax[0, 0].scatter(
        s.easting_m / 1000,
        s.northing_m / 1000,
        c=s.yield_ls,
        s=65,
        cmap="viridis",
        edgecolors="k",
        linewidth=0.3,
    )
    fig.colorbar(im, ax=ax[0, 0], label="Reported yield (L/s)")
    ax[0, 0].set(
        title="A | Published borehole sites",
        xlabel="Reported easting (km)",
        ylabel="Reported northing (km)",
        aspect="equal",
    )
    names = list(allpred["random"].columns)
    x = np.arange(len(names))
    width = 0.25
    for i, tag in enumerate(["random", "spatial_15km", "spatial_15km_buffer2"]):
        ax[0, 1].bar(
            x + (i - 1) * width,
            [summary["validation"][tag]["metrics"][m]["mae_ls"] for m in names],
            width,
            label=tag,
        )
    ax[0, 1].set(
        xticks=x,
        xticklabels=names,
        ylabel="Out-of-fold MAE (L/s)",
        title="B | Validation design matters",
    )
    ax[0, 1].legend(fontsize=8)
    for m in names:
        ax[1, 0].scatter(
            s.yield_ls, allpred["spatial_15km_buffer2"][m], s=18, alpha=0.65, label=m
        )
    ax[1, 0].plot([0.3, 3.1], [0.3, 3.1], "k--")
    ax[1, 0].set(
        xlabel="Observed (L/s)",
        ylabel="Held-out prediction (L/s)",
        title="C | Buffered spatial predictions",
    )
    ax[1, 0].legend(fontsize=8)
    im = ax[1, 1].scatter(
        s.easting_m / 1000,
        s.northing_m / 1000,
        c=s.bootstrap_sd_ls,
        s=65,
        cmap="magma",
        edgecolors="k",
        linewidth=0.3,
    )
    fig.colorbar(im, ax=ax[1, 1], label="Bootstrap SD (L/s)")
    ax[1, 1].set(
        title="D | Ridge fit sensitivity at sites",
        xlabel="Reported easting (km)",
        ylabel="Reported northing (km)",
        aspect="equal",
    )
    fig.suptitle("HydroMap AI | Secondary observations, northern Ondo, Nigeria")
    fig.savefig(out / "observed_benchmark.png", dpi=180)
    plt.close(fig)
    z = synthetic()
    fig, ax = plt.subplots(1, 3, figsize=(12, 4), layout="constrained")
    for a, key, title in zip(
        ax,
        ["resistivity_ohmm", "clay", "transmissivity_proxy"],
        [
            "Electrical resistivity (ohm m)",
            "Clay fraction proxy",
            "Transmissivity proxy (m²/day)",
        ],
    ):
        im = a.imshow(
            z[key],
            origin="lower",
            extent=(-0.5 / 69, 1 + 0.5 / 69, -0.5 / 69, 1 + 0.5 / 69),
        )
        fig.colorbar(im, ax=a, shrink=0.8)
        a.set(title=title, xlabel="Synthetic x", ylabel="Synthetic y")
    fig.suptitle(
        "Conceptual simulation ONLY | Conductive clay is not necessarily productive"
    )
    fig.savefig(out / "synthetic_physics.png", dpi=180)
    plt.close(fig)
    print(json.dumps(summary, allow_nan=False, indent=2))


if __name__ == "__main__":
    main()
