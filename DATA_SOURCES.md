# Data provenance and institutional source register

## Used directly in the experiment

Elemile, O. O., Falowo, O. O., Arijenwa, A. Z., Omole, D. O., & Ijaware, V. A. (2020). Hydraulic properties determination from pumping test in Northern areas of Ondo state, South-western Nigeria for groundwater development. IOP Conference Series: Earth and Environmental Science 445, 012022. https://doi.org/10.1088/1755-1315/445/1/012022

Source PDF: https://eprints.lmu.edu.ng/3844/1/14%20Paper%20on%20Hydrauliv%20Potentials.pdf — Table 1, printed page 6 (PDF page 7). Table credits Water Corporation of Ondo State, Nigeria. The paper is CC BY 3.0. https://creativecommons.org/licenses/by/3.0/ . CSV is a transcription of published factual data, with standardized headers, row ID, geology codes unchanged, and constant 1 hp pump capacity omitted. No new field measurements. OpenAFRICA catalogue: https://open.africa/dataset/boreholes-in-ondo-state (CSV retrieval unavailable locally). Original paper text was inspected; screenshot retrieval failed. Coordinates are reported eastings/northings in metres; UTM zone/datum not confirmed, so no geographic reprojection is attempted. Duplicate coordinates at rows 8 and 18 have different geology and yields; raw rows retained, modelling aggregates yields and flags geology MIXED. Screen lengths may be affected by reporting errors, not used for model predictors. No failed wells are recorded. The target is reported pumping-test discharge, not sustainable yield, water quality or drilling success probability.

## Malawi browser benchmark

Mhango, E., Paterson, F. & Kumpukwe, P. (2026). [Borehole Forensics 4 – Pumping Test Data 2018–2024](https://doi.org/10.5281/zenodo.15800110), BASEFlow / openwashdata v0.1.1, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [browser subset](docs/data/malawi.json) selects positive borehole step rates, retains rounded positions and test flags, and adds an approximate local grid. See [research notes](RESEARCH_NOTES.md) for the pinned CSV, units, projection and selection counts. The Python Ondo benchmark remains independent.

## Consulted institutional sources / future acquisition, NOT model inputs

- Nigeria Hydrological Services Agency (NIHSA): https://www.nihsa.gov.ng/ ; https://nihsa.gov.ng/what-we-do — national groundwater monitoring, hydrogeophysics and data requests. No site-level records acquired.
- Oyo State RUWASSA: https://ruwassa.oyostate.gov.ng/operations-and-administration/ — borehole rehabilitation and rural water support. No measurements acquired.
- Nigeria Integrated Water Resources Management Commission: https://niwrmc.gov.ng/ — abstraction regulation and sustainable resource management. No data acquired or legal compliance determination made.
- BGS Africa Groundwater Atlas: https://www.bgs.ac.uk/geology-projects/africa-groundwater-atlas/ ; https://africagroundwateratlas.org/downloadGIS.html — national hydrogeology shapefiles at 1:5 million, CC BY-SA. Regional context only, inappropriate for individual borehole siting. Not downloaded or joined.
- MacDonald et al. (2023), Quantitative maps of groundwater resources in Africa, BGS/NGDC: https://doi.org/10.5285/e37d09e7-6388-494b-99c8-10958d6d78c4 — 5 km continental estimates, not point measurements. OGL acknowledgement required when reproduced. Not downloaded.
- BGS Africa Groundwater service: https://map.bgs.ac.uk/arcgis/rest/services/Africa_Groundwater/Africa_Groundwater_v2/MapServer — regional productivity, storage, recharge and vulnerability layers. Not used.
- UNESCO IHP-WINS: https://ihp-wins.unesco.org/dataset/groundwater-productivity-in-africa — regional estimated yields. Not used.
- NASA POWER daily API: https://power.larc.nasa.gov/docs/services/api/temporal/daily/ — climate variables, not direct groundwater recharge. Not used.
- Taraba Hydrogeological Platform: https://tachs.org.ng/data — borehole, VES and pumping-test catalogue; access/licence must be checked. Not used.
- Ejepu et al. (2026), Minna basement complex borehole validation data, https://doi.org/10.17632/f7stkx3tz4.1 — 103 boreholes with productive/nonproductive outcomes and criteria; access unavailable locally. Not used or claimed as validation.
- Existing Eruwa repo https://github.com/TheABZ/geophysical-eruwa-suite — metadata conflict: CST CSV has ten stations 0–135 m and columns 5–30 m, whereas README states 21 stations over 200 m, spacing 10–60 m. Sounding CSV clean/noisy columns require provenance confirmation. Excluded from observed benchmark; no alteration to original.

- Water Corporation of Oyo State: https://wcos.oyostate.gov.ng/objectives-functions/ — public water supply remit; no site records acquired.
- IGRAC Global Groundwater Information System: https://ggis.un-igrac.org/ — groundwater observations and monitoring portal; no records joined.
- USGS MODFLOW 6 documentation: https://pubs.usgs.gov/publication/tm6A55 — control-volume flow methodology background; no MODFLOW software used.
