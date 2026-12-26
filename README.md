# HydroMap AI · Scientific Modeling Workbench

[GitHub Pages workbench](https://theabz.github.io/hydromap-ai/) · [Manuscript (PDF)](docs/hydromap-ai-manuscript.pdf) · [Methods](METHODS.md) · [Source register](DATA_SOURCES.md) · [Original results](VERIFIED_RESULTS.md)

Bring a borehole survey or an electrical sounding to the browser, or start with the published Ondo State example. In the Ondo sample, inverse-distance weighting reaches pooled R² = 0.668 on random folds and −0.422 on 15 km blocks with a 2 km exclusion buffer. Every model has negative pooled R² on every spatial design tested on those sites.

## Workbench

Open **Spatial validation** and select either IDW score to change the split. The map highlights one fold. Scores use all held-out sites. **Observations** traces 37 pumping tests to 36 sites and flags suspect source measurements.

Choose **Check grid sensitivity** to see whether moving the boundaries changes the comparison. Set a block width and exclusion buffer in metres, then run the check. Each of four placements uses the same sites, fold count and requested buffer. Inspect the training support and download the CSV to keep the per-site predictions. This optional experiment stays in the tab and is omitted from shared links. The published scores above use the original partitions.

Switch between **Ondo State**, [**Malawi step tests**](https://theabz.github.io/hydromap-ai/?scenario=malawi#validation), **Alluvial Basin [Synthetic]** and **Fractured Ridge [Synthetic]** to compare leakage. The synthetic surveys share 60 locations. The **Ambiguity** lab independently explores how clay and saturation can produce similar electrical responses.

In **Flow**, turn on Darcy arrows and a pumping well. Drag the position sliders or select a cell on the head map. Positive Q extracts water and negative Q injects it. The drawdown map compares the solution to the same domain without a well. This experiment assumes confined steady flow. On the uniform grid, compare drawdown at two distances against the Thiem equation. Keep the well at least 20 m from the edges.

Charts support SVG, PNG and CSV export. Share links preserve built-in scenarios, model parameters and theme. Imported readings stay in browser memory for this tab and are cleared on reload. Export results before leaving. A link cannot reproduce a private survey.

### Import a survey

Each import dialog offers a synthetic CSV. Try the [boreholes](docs/examples/boreholes-synthetic.csv), [Wenner](docs/examples/wenner-synthetic.csv) or [Schlumberger](docs/examples/schlumberger-synthetic.csv) example before loading field data.

Choose **Import boreholes** in Validation or Observations. Select a UTF-8 CSV or paste rows. Use projected metres for x and y in one coordinate system and L/s for discharge. The workbench does no coordinate conversion. All fields after discharge are optional. Use metres for lengths and leave missing optional values blank.

```csv
x,y,discharge,drawdown,elevation,geology,total_depth,screen_length
0,0,2.4,6,82,Sand,55,15
125,50,1.8,5,79,Clay,40,10
250,300,3.1,8,93,"Sand, coarse",60,18
450,210,0.9,,80,Rock,50,12
```

Duplicate locations are averaged for validation. The original rows retain calculated specific capacity and screen-length flags. In a worker, the browser computes random, spatial block and buffered spatial predictions using the training mean and IDW. Two distinct sites are the minimum. Small surveys are useful for checking inputs, with limited evidence for spatial generalization. The published ridge, forest and bootstrap results belong only to Ondo.

In **Resistivity**, choose Wenner or Schlumberger before **Import sounding**. Enter spacing in metres (Wenner a or Schlumberger AB/2) and apparent resistivity in Ω·m. With two columns, Schlumberger uses a single MN/AB ratio from 0.001 to 0.2. Set it to the value used in your survey.

```csv
spacing,rho_a
1,90
5,94
10,111
20,181
50,310
120,490
```

If potential electrodes moved during the Schlumberger survey, add `mn2` for MN/2 in metres. The workbench then uses the reported geometry at each reading and locks the array type until you restore synthetic data or replace the survey. Repeated AB/2 values are allowed. Each MN/AB ratio must stay within the supported range.

Both arrays accept `sigma_log`, the standard deviation of natural log apparent resistivity. A value of 0.025 corresponds to roughly 2.5% relative scatter for small errors. Supply uncertainties from your measurement process or omit the column for equal weighting. Use a named header and complete each supplied column throughout the sounding.

```csv
spacing,rho_a,mn2,sigma_log
1,90.9153,0.2,0.025
8,95.319,1,0.025
24,179.8753,3,0.15
64,293.7694,3,0.025
```

**Run inversion** fits two layers in log space. With uncertainty supplied, the solver gives more weight to precise readings. Use the standardized residual plot to inspect deviations beyond ±2σ. Every row remains in the fit. **3 layers** is a forward explorer with H, K, A and Q presets.

Both importers accept one record per line, up to 512 KiB per file, with at most 1,000 borehole records or 100 sounding readings. Supply at least four distinct positive spacings. Headers are optional for boreholes in the displayed order and for two-column soundings. Decimal numbers use a period. Quote text containing commas.

The static site uses native ES modules, SVG, Canvas and browser workers. It loads local fixtures from `docs/data/`. No backend, external mapping service or npm build is required. For local development run `python -m http.server 4173 --directory docs` and open port 4173 in a browser. GitHub Pages should serve `main` from `/docs`.

## Research manuscript

Gabriel Chiazor Unomah · THEABZBRAND (December 2026). [*Spatial Validation and Hydrogeophysical Uncertainty in Basement-Complex Groundwater Assessment*](docs/hydromap-ai-manuscript.pdf). Independent preprint, 14 pages. This study has not undergone peer review.

[Study notes and earlier draft](MANUSCRIPT.md) · [Reference code at b8b6965](https://github.com/TheABZ/hydromap-ai/tree/b8b6965ffcbfcd343e5942abf2fe9c867cebc638)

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

The [live Pages check](https://github.com/TheABZ/hydromap-ai/actions/workflows/pages-smoke.yml) verifies the published files against the checkout and tests all five modules in desktop and touch Chrome. Each viewport checks 48 standard exports, eight additional CSV exports and one example download. Each run includes light and dark screenshots in the **live-pages** artifact. For a local run, install Playwright 1.62.0 with Chrome or Chromium and serve the site at `http://127.0.0.1:4173/hydromap-ai/`. Run `python tests/pages_smoke.py --local`.

## Evidence and limits

Open **Methods & sources** in each module for references. The [research notes](RESEARCH_NOTES.md) cover the validation designs, physics checks and data filters. The [source catalogue](docs/data/references.json) powers the in-browser guides.

The Malawi benchmark adapts [Mhango, Paterson & Kumpukwe, BASEFlow / openwashdata](https://doi.org/10.5281/zenodo.15800110) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It groups 100 positive maximum step-test rates into 95 rounded locations on an approximate local grid. The source datum is unspecified. Compare validation designs within each dataset.

The Ondo table adapts [Elemile et al. (2020), Table 1](https://doi.org/10.1088/1755-1315/445/1/012022), credited to the Water Corporation of Ondo State, Nigeria, under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). We transcribed and flagged records, then averaged coincident coordinates for evaluation. The original metre grid has an unconfirmed zone and datum. No failed wells, field resistivity or water chemistry are available. These examples cannot establish drilling success, safe water or sustainable abstraction. The data attribution applies to the source table. No software licence has been selected.

## Author

Built by **Gabriel Chiazor Unomah · THEABZBRAND**
[GitHub](https://github.com/TheABZ) · [Substack](https://substack.com/@gabrielunomah)
