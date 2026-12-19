# HydroMap AI · Scientific Modeling Workbench

[GitHub Pages workbench](https://theabz.github.io/hydromap-ai/) · [Methods](METHODS.md) · [Source register](DATA_SOURCES.md) · [Original results](VERIFIED_RESULTS.md)

How well does a borehole discharge model transfer beyond nearby observations? In this sample, inverse-distance weighting reaches pooled R² = 0.668 on random folds and −0.422 on 15 km blocks with a 2 km exclusion buffer. Every model has negative pooled R² on every tested spatial design.

## Workbench

Open **Spatial validation** and select either IDW score to change the split. The map highlights one fold. Scores use all held-out sites. **Observations** traces 37 pumping tests to 36 sites and flags suspect source measurements.

Three independent synthetic laboratories explore two-layer Wenner sounding and inversion, electrical ambiguity in clay and fractured rock, and confined flow through a uniform or heterogeneous aquifer. Each chart supports SVG, PNG and CSV export. Links preserve the scenario and theme.

The static site uses native ES modules, SVG, Canvas and browser workers. It loads local fixtures from `docs/data/`. No backend, external mapping service or npm build is required. For local development run `python -m http.server 4173 --directory docs` and open port 4173 in a browser. GitHub Pages should serve `main` from `/docs`.

## Reproduce the research

Use Python 3.12 in a virtual environment and Node 24. Run from the repository root.

```sh
python -m pip install --require-hashes -r requirements.lock
python -m pytest -q
python benchmark.py
python physics_benchmark.py
node --test tests/web/*.test.mjs
```

The Python scripts write figures, predictions and diagnostics to `results/`. The Linux reference lock records the tested environment. `requirements.txt` contains supported ranges. To refresh browser data, run `python scripts/export_workbench.py` and rerun the Node tests. Review the fixture diff before committing. The browser recomputes mean and IDW predictions, scores and synthetic physics. It replays ridge, forest and bootstrap results from Python.

The [live Pages check](https://github.com/TheABZ/hydromap-ai/actions/workflows/pages-smoke.yml) verifies the published files against the checkout and tests all five modules in desktop and touch Chrome. Each run includes light and dark screenshots in the **live-pages** artifact. For a local run, install Playwright 1.62.0 with Chrome or Chromium and serve the site at `http://127.0.0.1:4173/hydromap-ai/`. Run `python tests/pages_smoke.py --local`.

## Evidence and limits

The observed table adapts [Elemile et al. (2020), Table 1](https://doi.org/10.1088/1755-1315/445/1/012022), credited to the Water Corporation of Ondo State, Nigeria, under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). We transcribed and flagged records, then averaged coincident coordinates for evaluation. The original metre grid has an unconfirmed zone and datum. No failed wells, field resistivity or water chemistry are available. These examples cannot establish drilling success, safe water or sustainable abstraction. The data attribution applies to the source table. No software licence has been selected.

## Author

Built by **Gabriel Chiazor Unomah · THEABZBRAND**
[GitHub](https://github.com/TheABZ) · [Substack](https://substack.com/@gabrielunomah)
