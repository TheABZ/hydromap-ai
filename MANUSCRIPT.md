# Spatial validation and hydrogeophysical uncertainty in basement-complex groundwater assessment

**HydroMap AI v2 — independent computational portfolio study**

## Abstract
The study examines the credibility of groundwater-yield estimation when observations are spatially clustered and geological properties are uncertain. Secondary pumping-test records from 37 northern Ondo boreholes form the observational experiment; exact coordinate duplication is resolved by aggregation, leaving 36 sites. Mean prediction, inverse-distance weighting, ridge and random forest are compared using random and spatial validation, with a separation buffer. A separate synthetic landscape illustrates why conductivity does not uniquely identify a productive aquifer. The benchmark records actual errors rather than assuming machine learning improves upon simpler methods. This is not a validated groundwater prospectivity or water-safety map.

## 1. Motivation and research questions
Weathered and fractured crystalline rock can provide groundwater even when fresh basement has low primary permeability. However, fracture connectivity, clay content, saturation, seasonal recharge and well construction control actual discharge. A visually convincing map can overstate its evidence. The aim is to develop a reproducible framework that distinguishes electrical indicators, measured discharge, predictive performance and uncertainty.

Objectives: (i) derive basic geoelectrical and hydraulic relationships; (ii) audit provenance and units; (iii) evaluate predictive baselines against supervised learning; (iv) assess spatial leakage, block-size sensitivity and model fit variability; (v) demonstrate electrical nonuniqueness; (vi) specify requirements for a genuine field-validated prospectivity map.

## 2. Physics: groundwater flow and well discharge
Darcy's law for a saturated isotropic porous continuum is q = −K ∇H, where q is Darcy flux (m/day), K is hydraulic conductivity (m/day), and H is hydraulic head (m). Across a cross-section A, Q = q·n A. For a homogeneous saturated layer of thickness b, integrating horizontal flux over thickness gives transmissivity T = Kb (m²/day). The mass conservation equation for confined flow under standard assumptions is S ∂H/∂t = ∇·(T∇H) + W, with dimensionless storativity S and source term W (m/day). These laws are background, not a fitted site flow model here.

At a pumping test, empirical specific capacity C = Q/s, with discharge Q and drawdown s. Since one L/s equals 86.4 m³/day, C = 86.4 Q_L/s / s_m in m³/day per m. This is a well-performance indicator conditional on pumping history, not a direct measurement of transmissivity or sustainable yield. Deriving predictors from measured discharge and then predicting that discharge would leak the target; C and pumping-test drawdown are therefore excluded.

## 3. Electrical methods and ambiguity
For a surface current source in a homogeneous half-space, hemispherical current conservation gives J = I/(2πr²). Ohm's law E = ρJ and E = −dV/dr give V = ρI/(2πr) with zero potential at infinity. Superposition of a source/sink yields ΔV/I = ρ/(2π)(1/AM − 1/BM − 1/AN + 1/BN). For equally spaced Wenner A-M-N-B electrodes, the geometric factor is 2πa; hence apparent resistivity ρa = 2πa ΔV/I. In heterogeneous media it is a spatially weighted response, not directly the resistivity at a point. Pseudodepth does not equal true interface depth. For layers with h_i and ρ_i, longitudinal conductance S_e = Σh_i/ρ_i (siemens), transverse resistance R_t = Σh_iρ_i (ohm m²). These are electrical, not hydraulic, quantities. Clay surface conduction and saline water can both create low resistivity even when permeability or potable-water suitability is poor. Archie's relation is appropriate only under restricted clean porous-medium conditions; it is not calibrated here.

## 4. Data provenance
The observed dataset transcribes Table 1 of Elemile et al. (2020), a study of northern Ondo State with records attributed to the Water Corporation of Ondo State. The original row identifiers, coordinate values, lithology codes and reported discharge are retained. Exact coordinate duplication at rows 8/18 is kept in raw data; modelling uses mean discharge and MIXED geology. Coordinate reference zone/datum was not confirmed; plots remain in original metre coordinates. No failed wells or water chemistry are available. The Eruwa dataset is excluded because the repository's metadata and table dimensions conflict. See DATA_SOURCES.md for full source and licensing details.

## 5. Predictors and validation
Target y is reported pumping-test discharge in L/s. Regression uses elevation and geology only. Well depth, static water level, screen length and drawdown are not used because availability before drilling is uncertain or because they represent post-drilling information. IDW uses location; mean is a no-covariate baseline. No model uses target-derived hydraulic characteristics. Ridge minimizes Σ(y−Xβ)²+α||β||² with α=2, where elevation is standardized and geology one-hot encoded within each training fold. Forest averages 150 regression trees with minimum leaf size 3. IDW estimates y(x)=Σd(x,x_i)^−2 y_i / Σd(x,x_i)^−2, returning the mean of exact coincident sites. These are fixed choices, not optimized results.

Five-fold shuffled CV is compared with grouped CV using square 10, 15 and 20 km blocks defined by floor(easting/block width), floor(northing/block width). A 2 km buffered 15 km split additionally excludes training sites close to any test site. No test observation contributes to model fitting. Grouped blocks need not be contiguous; even buffered CV is an imperfect approximation to regional transfer. Performance is pooled from out-of-fold predictions: MAE=Σ|y−ŷ|/n, RMSE=√[Σ(y−ŷ)²/n], R²=1−Σ(y−ŷ)²/Σ(y−ȳ)², bias=mean(ŷ−y). Negative R² is possible and important.

## 6. Uncertainty and synthetic demonstration
Site-level bootstrap resampling gives the standard deviation of 80 ridge predictions at observed covariates. This describes fit sensitivity under an IID-site resampling approximation; spatial dependence and residual noise are not accounted for, so it is not a prediction interval. Synthetic coordinates are arbitrary. Fracture and clay fields are generated analytically; saturation lowers a toy resistivity response, clay lowers it further while suppressing a conductivity proxy. The synthetic transmissivity proxy uses K times saturated thickness. This is a conceptual sensitivity demonstration, not an inversion or a calibrated petrophysical law. It intentionally avoids interpreting every conductive feature as groundwater.

## 7. Results and interpretation
The committed code generates metrics, all out-of-fold predictions, the sampled-site figure and synthetic figure. See the Actions artifact and verified results supplement when available. Do not assume a more complex model wins: small, clustered observations and different rock units can make transfer difficult. The purpose of random versus grouped and buffered splits is to reveal validation sensitivity, not to establish universally superior performance. The source table has 37 positive discharge records (0.40–2.98 L/s); this range excludes undocumented failed wells and cannot establish drilling success.

## 8. Applicability and limitations
A robust operational assessment would require verified coordinates, consistent lithology coding, spatial predictor rasters, productive and failed wells, well construction data, independent test sites, repeated pumping tests, seasonality, abstraction monitoring and water quality. Continental-scale BGS layers offer context but cannot resolve individual basement fractures. Climate data may support recharge studies but precipitation is not recharge. No water quality, sustainable abstraction, site selection, recharge estimate, flow simulation, real ERT inversion or field validation at Eruwa is claimed. Public agencies are potential partners and sources, not project endorsers. Code uses freely available dependencies; no paid data or services.

## 9. Conclusion
The project integrates physical reasoning and explicit statistical testing while preserving the distinction between measured quantities and simulated indicators. The framework is designed to support scientific scrutiny and future data integration, not to authorize groundwater development.

## References
1. Elemile et al. (2020). Hydraulic properties determination from pumping test in Northern areas of Ondo state, South-western Nigeria for groundwater development. IOP EES 445 012022. https://doi.org/10.1088/1755-1315/445/1/012022
2. MacDonald et al. (2012). Quantitative maps of groundwater resources in Africa. Environmental Research Letters 7 024009. https://doi.org/10.1088/1748-9326/7/2/024009
3. Roberts et al. (2017). Cross-validation strategies for data with temporal, spatial, hierarchical, or phylogenetic structure. Ecography. https://doi.org/10.1111/ecog.02881
4. A multi-criteria decision analysis for groundwater potential evaluation in parts of Ibadan, southwestern Nigeria (2020). Applied Water Science. https://doi.org/10.1007/s13201-020-01311-2
5. British Geological Survey. Africa Groundwater Atlas. https://www.bgs.ac.uk/geology-projects/africa-groundwater-atlas/
6. NIHSA. https://www.nihsa.gov.ng/
7. Oyo RUWASSA. https://ruwassa.oyostate.gov.ng/operations-and-administration/
8. NIWRMC. https://niwrmc.gov.ng/

## Supplementary numerical physics experiments
The two-layer Wenner surface response uses reflection coefficient k=(rho2−rho1)/(rho2+rho1) and the image-series surface potential F(r)=1/r+2Σ k^n/√(r²+(2nh)²). Substituting source/sink superposition into the Wenner voltage difference gives rho_a=2a rho1[F(a)−F(2a)]. It tends to rho1 at shallow spacing and rho2 at very large spacing. We retain 300 terms, suitable for the moderate contrasts in the benchmark; extreme contrasts require checking truncation. An independent simulation uses rho1=90 ohm m, rho2=650 ohm m, h=12 m, 30 spacings 1–150 m and Gaussian log-noise SD 0.025. Log-residual least squares estimates the three positive parameters with bounded optimization. This is a matched-model synthetic inverse problem, not Eruwa inversion or a proof of field identifiability.

The steady confined hydraulic model solves ∇·(T∇H)=0 in a 200 m by 100 m synthetic rectangular domain, with fixed west/east heads of 20/10 m and zero north/south flux. For neighbouring cells i,j, conductance C_ij=(2T_iT_j/(T_i+T_j))A_face/d_ij; the balance Σ C_ij(H_i−H_j)=0 produces a sparse linear system. Boundary conductance uses half-cell distance. Internal face flux cancels pairwise. At uniform T=10 m²/day the analytical head is H=20−10x/200 and total flow is T Ly (20−10)/Lx=50 m³/day. A heterogeneous synthetic channel tests conservation under variable T. This is steady 2D confined flow without recharge or wells; no site hydraulic head prediction is claimed. Numerical verification of the discretization does not validate its geological assumptions.

Additional references: USGS MODFLOW 6 groundwater flow model documentation, https://pubs.usgs.gov/publication/tm6A55 ; Analysis of apparent resistivity in a multi-layer earth structure, https://doi.org/10.1109/61.53062 .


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