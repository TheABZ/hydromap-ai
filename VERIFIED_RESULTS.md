# Verified results — HydroMap AI v2

The [GitHub workflow](https://github.com/TheABZ/hydromap-ai/actions/runs/48104924236) completed successfully on source commit 4b2c1ae4679c0e30616584e3cc673a704feea0d1. All 21 automated tests passed (1.75 s). Numerical outputs below are from that workflow. No new field measurements or independent external validation are claimed.

## Observational benchmark
37 records, 36 unique reported coordinate locations; mean raw reported discharge 1.3224 L/s, range 0.40–2.98 L/s. Specific capacity computed directly from discharge and drawdown spans 3.93–135.51 m³/day per metre. The source paper's abstract appears to conflate discharge and derived capacity: multiplying the mean raw discharge by 86.4 gives 114.26 m³/day, not 25.5654 m³/day. The benchmark uses Table 1 discharge values in L/s, not that abstract value or Table 2 derived quantities.

| Validation | Model | MAE L/s | RMSE L/s | Pooled R² | Bias L/s |
|---|---|---:|---:|---:|---:|
| random | mean | 0.5384 | 0.7654 | -0.0463 | 0.0019 |
| random | idw | 0.2978 | 0.4313 | 0.6677 | 0.0928 |
| random | ridge | 0.4507 | 0.5750 | 0.4096 | -0.0031 |
| random | forest | 0.4334 | 0.5230 | 0.5114 | -0.0090 |
| spatial_10km | mean | 0.6660 | 0.9012 | -0.4504 | 0.0191 |
| spatial_10km | idw | 0.6950 | 0.9476 | -0.6036 | 0.0138 |
| spatial_10km | ridge | 0.6406 | 0.8729 | -0.3608 | -0.0878 |
| spatial_10km | forest | 0.6236 | 0.8870 | -0.4053 | -0.1709 |
| spatial_15km | mean | 0.6521 | 0.8938 | -0.4269 | 0.0052 |
| spatial_15km | idw | 0.5572 | 0.8630 | -0.3300 | -0.2215 |
| spatial_15km | ridge | 0.6313 | 0.8660 | -0.3395 | -0.1307 |
| spatial_15km | forest | 0.6298 | 0.8863 | -0.4028 | -0.1944 |
| spatial_20km | mean | 0.6677 | 0.9031 | -0.4565 | 0.0208 |
| spatial_20km | idw | 0.7016 | 0.9531 | -0.6223 | 0.0194 |
| spatial_20km | ridge | 0.6338 | 0.8702 | -0.3523 | -0.0828 |
| spatial_20km | forest | 0.6141 | 0.8828 | -0.3918 | -0.1760 |
| spatial_15km_buffer2 | mean | 0.6575 | 0.8968 | -0.4365 | 0.0106 |
| spatial_15km_buffer2 | idw | 0.5931 | 0.8922 | -0.4218 | -0.1752 |
| spatial_15km_buffer2 | ridge | 0.6328 | 0.8676 | -0.3444 | -0.1229 |
| spatial_15km_buffer2 | forest | 0.6315 | 0.8873 | -0.4061 | -0.1890 |

IDW random-fold R² 0.6677 falls to -0.4218 under the buffered spatial design. Random folds allowed a nearest train/test pair of 11.704699910719626 m; buffered folds had minimum 2.488 km. All spatial designs yielded negative pooled R² for every model. This indicates poor spatial transfer within this sample; it does not establish a universal performance penalty. Pooled R² is relative to the global observed mean, not the fold-wise training-mean baseline; compare MAE separately. The geographically clustered high yields are poorly recovered when held out. No model is qualified for practical siting. Bootstrap ridge prediction SD across observed sites: 0.052–0.293 L/s, median 0.133 L/s; this is fit sensitivity, not a calibrated interval.

## Synthetic physics verification
A two-layer synthetic inversion recovered 90.0914, 626.3478, 11.7521 from true values 90 Ωm, 650 Ωm and 12 m, with log residual RMS 0.02142. Uniform confined flow: analytical discharge 50 m³/day; computed inflow 50.000000000 m³/day, maximum head error 1.165e-12 m. Heterogeneous synthetic flow: inflow 80.7963 m³/day, absolute mass imbalance 1.819e-12 m³/day. These are numerical verification experiments under idealized assumptions, not estimates for Ondo or Eruwa.

All figures, full predictions, metrics and environment versions are in the workflow artifact (retention limited). The committed JSON records the exact logged metrics. Reproduce by running benchmark.py and physics_benchmark.py.