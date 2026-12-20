# Spatial Validation and Hydrogeophysical Uncertainty in Basement-Complex Groundwater Assessment

**Gabriel Chiazor Unomah · THEABZBRAND**

December 2026 · Independent preprint · No peer review

[Read the manuscript (PDF, 14 pages)](docs/hydromap-ai-manuscript.pdf) · [Open the workbench](https://theabz.github.io/hydromap-ai/) · [Reproduce the study](README.md#reproduce-the-research)

The study compares four models across five validation designs using 37 published pumping tests at 36 locations in northern Ondo State, Nigeria. Six high-discharge sites accounted for 78.1% of the squared prediction error for inverse-distance weighting in the buffered spatial test, compared with 2.5% under random splitting.

The [reference code and data](https://github.com/TheABZ/hydromap-ai/tree/b8b6965ffcbfcd343e5942abf2fe9c867cebc638) correspond to the revision cited in the paper. See the accompanying methods for [grid placement](METHODS.md#sensitivity-to-grid-placement), [three-layer responses](METHODS.md#electrode-geometry-and-layered-resistivity), [weighted inversion results](METHODS.md#measurement-uncertainty-and-inversion) and [pumping and injection](METHODS.md#well-and-flux-convention).

---

## Earlier Markdown draft

The text below preserves the original study design. The December 2026 PDF above is the current manuscript.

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
A robust operational assessment would require verified coordinates, consistent lithology coding, spatial predictor rasters, productive and failed wells, well construction data, independent test sites, repeated pumping tests, seasonality, abstraction monitoring and water quality. Continental-scale BGS layers offer context but cannot resolve individual basement fractures. Climate data may support recharge studies but precipitation is not recharge. No water quality, sustainable abstraction, site selection, recharge estimate, field-calibrated flow simulation, real ERT inversion or field validation at Eruwa is claimed. Public agencies are potential partners and sources, not project endorsers. Code uses freely available dependencies; no paid data or services.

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
The two-layer Wenner surface response uses reflection coefficient k=(rho2−rho1)/(rho2+rho1) and the image-series surface potential F(r)=1/r+2Σ k^n/√(r²+(2nh)²). Substituting source/sink superposition into the Wenner voltage difference gives rho_a=2a rho1[F(a)−F(2a)]. It tends to rho1 at shallow spacing and rho2 at very large spacing. The original benchmark retained 300 terms. The current implementation bounds the omitted tail adaptively for both contrast signs. See [numerical checks](METHODS.md). An independent simulation uses rho1=90 ohm m, rho2=650 ohm m, h=12 m, 30 spacings 1–150 m and Gaussian log-noise SD 0.025. Log-residual least squares estimates the three positive parameters with bounded optimization. This is a matched-model synthetic inverse problem, not Eruwa inversion or a proof of field identifiability.

The steady confined hydraulic model solves ∇·(T∇H)=0 in a 200 m by 100 m synthetic rectangular domain, with fixed west/east heads of 20/10 m and zero north/south flux. For neighbouring cells i,j, conductance C_ij=(2T_iT_j/(T_i+T_j))A_face/d_ij; the balance Σ C_ij(H_i−H_j)=0 produces a sparse linear system. Boundary conductance uses half-cell distance. Internal face flux cancels pairwise. At uniform T=10 m²/day the analytical head is H=20−10x/200 and total flow is T Ly (20−10)/Lx=50 m³/day. A heterogeneous synthetic channel tests conservation under variable T. This is steady 2D confined flow without recharge or wells; no site hydraulic head prediction is claimed. Numerical verification of the discretization does not validate its geological assumptions.

Additional references: USGS MODFLOW 6 groundwater flow model documentation, https://pubs.usgs.gov/publication/tm6A55 ; Analysis of apparent resistivity in a multi-layer earth structure, https://doi.org/10.1109/61.53062 .

## Reference results

See [the original verified results](VERIFIED_RESULTS.md) and [current browser fixtures](docs/data/manifest.json).
