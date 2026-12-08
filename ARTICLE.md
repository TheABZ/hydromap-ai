# Beyond the groundwater potential map: why spatial validation matters in hydrogeophysics

Groundwater exploration in crystalline basement terrain is more than finding a conductive anomaly. A weathered or fractured rock may store and transmit water, but clay and mineralized water can also produce low electrical resistivity. The challenge is to connect measured physical properties with hydraulic outcomes without overstating their meaning.

HydroMap AI v2 is a computational research project that investigates this problem through an observational benchmark and a separate synthetic physics experiment.

## The research question
Can simple predictive models estimate reported borehole discharge when validation explicitly separates geographically clustered observations? How sensitive are the results to the choice of validation design?

## The physical foundations
Darcy's law relates groundwater flux to hydraulic head gradients and hydraulic conductivity. For a saturated layer, transmissivity equals hydraulic conductivity multiplied by thickness. Electrical resistivity is different: the Wenner geometric factor relates measured resistance to apparent resistivity, but that electrical response is not a unique measure of hydraulic permeability. This distinction motivates the project.

## Real observations
The observational experiment uses a published 2020 study of 37 boreholes in northern Ondo State, Nigeria, with records credited to the Water Corporation of Ondo State. The original authors and source are acknowledged. Exact coordinate duplicates are aggregated into 36 model sites, and conflicting geology labels are flagged. Reported discharge is not a sustainable-yield estimate.

## Computational design
The study compares four models: a training-mean baseline, inverse-distance weighting, ridge regression and random forest. Regression predictors are elevation and geology, not quantities calculated from the target yield. Random validation is compared with spatial blocks of different sizes and a buffered spatial test, preventing nearby sites within the chosen buffer from entering the training data.

## What the experiment can and cannot establish
The benchmark reports held-out prediction errors, including cases where a sophisticated model may underperform a simple baseline. A separate simulated landscape illustrates how conductive clay can be confused with water-bearing material. The simulated figures are not maps of Ondo or Eruwa.

A reliable groundwater development programme would still require verified field measurements, independent boreholes, pumping tests, recharge information, and water-quality assessments. The project is a reproducible research framework, not a borehole-siting or drinking-water tool.

Source, methodology and reproducibility: https://github.com/TheABZ/hydromap-ai

Primary data: Elemile et al. (2020), https://doi.org/10.1088/1755-1315/445/1/012022. Spatial validation: Roberts et al. (2017), https://doi.org/10.1111/ecog.02881.

#Hydrogeophysics #Groundwater #Geophysics #ScientificComputing #SpatialStatistics #WaterResources
