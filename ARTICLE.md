# Beyond the Groundwater Potential Map: Why Spatial Validation Matters in Hydrogeophysics

## Introduction
Groundwater exploration in crystalline basement terrains involves much more than locating a conductive subsurface anomaly. Weathering and fracturing may create pathways for water, yet clay and mineralized water can also produce low resistivity. A scientifically useful groundwater model must distinguish electrical indicators from hydraulic behaviour, and distinguish predictive accuracy at sampled locations from the ability to generalize to new regions.

HydroMap AI v2 is an independent computational research portfolio project investigating these distinctions. It combines a secondary observational benchmark using Nigerian borehole records with separate synthetic numerical experiments in electrical resistivity and groundwater flow.

## Research aim
The objective is to investigate how physical modelling, spatial statistics and machine learning can contribute to groundwater assessment while explicitly accounting for the limitations of available evidence. The project compares simple and more complex prediction methods, tests their performance under geographic separation, and verifies numerical physics against analytical results.

## The physical foundations
Darcy's law relates groundwater flux to the hydraulic head gradient: q = −K∇H. For a homogeneous saturated layer of thickness b, transmissivity is T = Kb. Well specific capacity can be estimated as discharge divided by drawdown, but it depends on pumping conditions and is not equivalent to sustainable yield.

Electrical resistivity describes another physical property. In a homogeneous half-space, current spreads hemispherically and the surface potential is inversely proportional to distance. Superposition of two current electrodes gives the Wenner apparent resistivity equation, ρa = 2πaR, where a is electrode spacing and R is measured resistance. Heterogeneous geology complicates interpretation. Low resistivity may result from saturation, clay or dissolved ions, and does not uniquely determine hydraulic conductivity.

## Observational data from Nigeria
The observational benchmark uses 37 pumping-test records from northern Ondo State published by Elemile and colleagues in 2020. The paper credits the Water Corporation of Ondo State. These are published secondary observations, not new field measurements. One coordinate occurs twice with conflicting geological labels; the model aggregates its discharge and flags the geology as mixed. The 36 resulting sites are analyzed using the reported metre coordinates without geographic reprojection because the coordinate reference zone and datum were not confirmed.

Reported discharge ranges from 0.40 to 2.98 litres per second, averaging 1.322 L/s across the original records. The dataset contains no documented failed wells, so it cannot establish drilling success probability.

## Computational methodology
Four predictors were compared: a training-mean baseline, inverse-distance weighting, ridge regression and random forest. Elevation and geological class were used as regression covariates. Quantities such as drawdown and hydraulic parameters derived from observed yield were excluded to avoid target leakage and reliance on information that may only be available after drilling.

A shuffled five-fold test was compared with spatial blocks of 10, 15 and 20 kilometres. A further 15-kilometre block experiment removed training locations less than 2 kilometres from test sites. Preprocessing was fitted separately within training folds. All results are pooled held-out predictions.

## The key result: a warning about spatial accuracy
Inverse-distance weighting achieved R² = 0.668 in random cross-validation, with mean absolute error 0.298 L/s. The nearest training and test locations in the random folds were only about 12 metres apart.

When geographic separation was imposed, the result changed substantially. Under the buffered spatial test, IDW R² fell to -0.422 and MAE rose to 0.593 L/s. The buffered random forest achieved R² = -0.406. Every model produced negative pooled R² across all tested spatial block designs.

This is a valuable negative result. It suggests that apparent predictive success under random splitting can depend strongly on the spatial clustering of observations. It does not prove that every groundwater model will behave similarly, but it cautions against presenting a high random-split score as evidence for new-location performance. The available data are insufficient for a reliable borehole-siting model.

## Independent numerical physics experiments
A separate two-layer electrical-resistivity inversion used synthetic values of 90 and 650 ohm metres and a 12-metre layer thickness. With controlled log-domain noise, the model recovered approximately 90.09 and 626.35 ohm metres and 11.75 metres. This matched-model experiment verifies the implementation, not the geology of a field site.

A finite-volume steady confined-flow solver was also tested. For a homogeneous rectangular domain, the theoretical flow rate was 50 cubic metres per day. The numerical result reproduced that value to floating-point precision. A separate heterogeneous synthetic model conserved inflow and outflow to an absolute imbalance of approximately 1.82e-12 cubic metres per day.

## Scientific significance and limitations
All 21 automated tests passed in the GitHub verification workflow. The project documents the published data source, exact numerical outputs, spatial validation design and physical assumptions. The synthetic physics experiments are deliberately separate from the observational regression benchmark: no actual resistivity measurements were available for the Ondo sites. Regional BGS maps, national monitoring portals and water agencies were consulted as potential sources, but their data were not used as model inputs.

A field-ready groundwater assessment would require confirmed coordinates, geophysical survey records, spatial predictor coverage, independent wells, pumping-test histories, recharge assessment and water-quality testing. No drinking-water safety, sustainable abstraction or borehole siting recommendation is implied.

## Conclusion
HydroMap AI illustrates the importance of asking not just whether a computational model produces a result, but whether the evidence supports the intended interpretation. In groundwater science, reporting the limitations of a model can be as important as reporting its successful predictions.

Source code and research documentation: https://github.com/TheABZ/hydromap-ai

Verified workflow: https://github.com/TheABZ/hydromap-ai/actions/runs/48104924236

References: Elemile et al. (2020), https://doi.org/10.1088/1755-1315/445/1/012022 ; Roberts et al. (2017), https://doi.org/10.1111/ecog.02881 ; MacDonald et al. (2012), https://doi.org/10.1088/1748-9326/7/2/024009 ; British Geological Survey, https://www.bgs.ac.uk/geology-projects/africa-groundwater-atlas/ ; USGS, https://pubs.usgs.gov/publication/tm6A55 .