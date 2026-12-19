from pathlib import Path
import json
import numpy as np
import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt
from physics import experiment, two_layer


def main():
    out = Path("results")
    out.mkdir(exist_ok=True)
    a, obs, truth, fit, rms, T, H, u, v = experiment()
    d = {
        "data_type": "synthetic only",
        "two_layer": {
            "true": truth.tolist(),
            "recovered": fit.tolist(),
            "log_residual_rms": rms,
            "noise_log_sd": 0.025,
        },
        "uniform_flow": u,
        "heterogeneous_flow": v,
    }
    (out / "physics_metrics.json").write_text(
        json.dumps(d, allow_nan=False, indent=2) + "\n"
    )
    fig, ax = plt.subplots(1, 3, figsize=(12, 4), layout="constrained")
    ax[0].loglog(a, obs, "o", ms=3, label="Synthetic noisy")
    ax[0].loglog(a, two_layer(a, *truth), "--", label="True model")
    ax[0].loglog(a, two_layer(a, *fit), label="Inversion")
    ax[0].set(
        xlabel="Wenner spacing (m)",
        ylabel="Apparent resistivity (ohm m)",
        title="A | Two-layer recovery",
    )
    ax[0].legend(fontsize=8)
    im = ax[1].imshow(T, origin="lower", extent=(0, 200, 0, 100))
    fig.colorbar(im, ax=ax[1], shrink=0.75, label="T (m²/day)")
    ax[1].set(title="B | Synthetic transmissivity", xlabel="x (m)", ylabel="y (m)")
    im = ax[2].imshow(H, origin="lower", extent=(0, 200, 0, 100))
    ax[2].contour(
        np.linspace(1.25, 198.75, 80),
        np.linspace(1.25, 98.75, 40),
        H,
        colors="white",
        linewidths=0.6,
    )
    fig.colorbar(im, ax=ax[2], shrink=0.75, label="Head (m)")
    ax[2].set(title="C | Steady hydraulic head", xlabel="x (m)", ylabel="y (m)")
    fig.suptitle(
        "HydroMap AI | Synthetic numerical verification, not field interpretation"
    )
    fig.savefig(out / "physics_benchmark.png", dpi=180)
    plt.close(fig)
    print(json.dumps(d, allow_nan=False, indent=2))


if __name__ == "__main__":
    main()
