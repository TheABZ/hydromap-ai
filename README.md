# HydroMap AI v2 | Groundwater evidence and spatial validation

A computational hydrogeophysics research prototype: an observed borehole-yield regression benchmark from northern Ondo State, Nigeria, alongside a deliberately separate synthetic resistivity/groundwater physics demonstration. The purpose is to assess whether spatial validation and leakage controls change the credibility of groundwater predictive models. **Not a drilling recommendation, aquifer reserve estimate or water-safety assessment.**

## What is included
- 37 published pumping-test records, 36 coordinate sites after exact duplicate aggregation.
- Physically meaningful Wenner geometric factor, layered Dar Zarrouk quantities and specific capacity.
- Mean baseline, inverse-distance weighting, ridge regression and random forest, with geology and elevation as the only regression predictors.
- Random folds, grouped spatial folds at 10/15/20 km, and 2 km separation sensitivity. No tuning on held-out folds.
- Bootstrap fit spread and explicitly synthetic electrical ambiguity demonstration.
- 21 automated tests and a reproducible CI workflow. All 21 tests passed in the [verified GitHub workflow](https://github.com/TheABZ/hydromap-ai/actions/runs/48104924236).
- [Source register and Eruwa audit](DATA_SOURCES.md), [research paper](MANUSCRIPT.md), [LinkedIn article](ARTICLE.md).

## Reproduce
```sh
python -m pip install -r requirements.txt
python -m pytest -q
python benchmark.py
python physics_benchmark.py
```
Outputs are generated in results/ and downloadable from [GitHub Actions](https://github.com/TheABZ/hydromap-ai/actions). The observed figure displays only sampled locations, not a prospectivity surface. No regional predictor grids were acquired. The synthetic figure is not an Eruwa or Ondo map.

## Data and ethics
Data from Elemile et al. (2020), Table 1, attributed to Water Corporation of Ondo State, CC BY 3.0. https://doi.org/10.1088/1755-1315/445/1/012022. See DATA_SOURCES.md for details and official agency sources. The study cannot infer failed-well probability, safe water or sustainable abstraction from positive reported discharges. No software licence selected yet.

## Independent physics verification
`physics.py` implements a two-layer Wenner image-series response, log-space parameter inversion, and a mass-conserving finite-volume steady confined flow model. The experiments are synthetic, not interpretations of the published boreholes. The flow solver is educational and does not replace MODFLOW or site calibration.

## Verified results
Random-split IDW R² = 0.668; all models had negative pooled R² under every tested spatial block design. This is a negative spatial-transfer result, not a drilling suitability map. [Full quantitative results](VERIFIED_RESULTS.md) and committed [observational metrics](examples/observed_metrics.json), [physics metrics](examples/physics_metrics.json) and [validation summary CSV](examples/validation_summary.csv).
