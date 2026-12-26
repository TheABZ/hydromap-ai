# HydroMap AI · research notes

Gabriel Chiazor Unomah · THEABZBRAND

[Open the workbench](https://theabz.github.io/hydromap-ai/) · [Machine-readable references](docs/data/references.json) · [Data sources](DATA_SOURCES.md)

## Which observations can the workbench compare?

**Ondo State, Nigeria** remains the default. [Elemile et al. (2020), Table 1](https://doi.org/10.1088/1755-1315/445/1/012022) supplies 37 records at 36 distinct coordinates. Water Corporation of Ondo State, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). The original transcription, flags, reported metre coordinates and grouped predictions are unchanged. The zone and datum remain unresolved.

**Malawi** adds a separate teaching benchmark for maximum step-test rates. Emmanuel Mhango, Finlay Paterson and Paul Kumpukwe (2026), [Borehole Forensics 4 – Pumping Test Data 2018–2024](https://doi.org/10.5281/zenodo.15800110), collected by BASEFlow, published by openwashdata, v0.1.1, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See the [pinned dictionary and citation](https://github.com/openwashdata/boreholeforensicspumpingtest/blob/fc1ea95987bcf4175c3ef65e9f54179162efdf42/README.md) and [adapted data](docs/data/malawi.json). The source URL, licence and changes at the top of the JSON apply to every row. Each sourceRow is the one-based CSV record number after the header.

| Selection from the [source CSV](https://raw.githubusercontent.com/openwashdata/boreholeforensicspumpingtest/fc1ea95987bcf4175c3ef65e9f54179162efdf42/inst/extdata/boreholeforensicspumpingtest.csv) | Count |
| --- | ---: |
| Published rows | 203 |
| Step Drawdown | 112 |
| Borehole or tubewell, pumping test possible | 108 |
| Positive max_pumping_rate in L/s after excluding six missing and two zero rates | 100 |
| Unique rounded positions used for CV | 95 |

The filter selects one test protocol and waterpoint type. Excluding zero and missing rates limits inference to positive recorded rates. A high maximum depends on the equipment and test schedule. These data cannot establish the probability of success or sustainable yield. Keep the two countries separate.

The original borehole_passed field has 54 NA entries in this subset. For water_level_stabilised, one response is No and five are N/A. Retain these rows and the original codes. The UI flags the six cases for review. Names, comments and other identifying fields are omitted.

**Spatial reference.** The source specifies latitude and longitude rounded to 0.01° for privacy, roughly one kilometre. It gives no geodetic datum. We use a defined local spherical equidistant cylindrical grid for regional distances. No EPSG code is inferred. The grid is a modelling choice with origin 34° E, 14° S, standard parallel 14° S and radius 6,371,000 m. In radians, x = R cos(φ₀)(λ − λ₀) and y = R(φ − φ₀). Offsets are rounded to metres for computation. Their precision is limited by the original rounding. Coordinates may merge different wells or shift block assignments. Group equal positions before splitting. Avoid well siting and overlays requiring a confirmed datum.

### Reproduce the subset

From the repository root with the project Python environment active, run

```sh
curl -fsSL https://raw.githubusercontent.com/openwashdata/boreholeforensicspumpingtest/fc1ea95987bcf4175c3ef65e9f54179162efdf42/inst/extdata/boreholeforensicspumpingtest.csv -o /tmp/hydromap-malawi.csv
python scripts/import_malawi.py /tmp/hydromap-malawi.csv
python scripts/export_workbench.py
node --test tests/web/*.test.mjs
```

The importer checks SHA-256 before parsing. The exporter refreshes the workbench manifest. The Node tests check grouping, projection, flags, splits and scores. The site loads static files only.

## What does the validation result mean?

[Malawi, buffered split](https://theabz.github.io/hydromap-ai/?scenario=malawi&scheme=buffered#validation) uses the same worker as custom surveys. The table reports HydroMap calculations from the CC BY 4.0 subset above. Inverse-square IDW and the training mean predict each location once. R² pools held-out predictions over five folds.

| Design | Test locations per fold | IDW R² | Training mean R² |
| --- | --- | ---: | ---: |
| Random | 19, 19, 19, 19, 19 | −0.181 | −0.022 |
| Spatial blocks | 56, 25, 5, 5, 4 | 0.018 | −0.032 |
| Blocks with buffer | 56, 25, 5, 5, 4 | −0.040 | −0.042 |

The default width is one quarter of the longest span, about 144.55 km. The buffer is one third of that width, about 48.18 km. These defaults describe survey extent. They provide no estimate of the residual correlation range. One large fold dominates the pooled comparison. Both buffered models score close to zero and the IDW advantage is small. Validate alternate grid positions and realistic separation distances before drawing a regional conclusion. The ranking seen in Ondo need not recur elsewhere.

- [Roberts et al. (2017), Ecography](https://doi.org/10.1111/ecog.02881) explain how dependence can make random validation optimistic. Blocking can also remove combinations of predictors, forcing extrapolation. Decide whether the use case is interpolation or regional transfer. Check what conditions the training folds cover. Evidence here is the [archived abstract](https://github.com/rudeboybert/forestecology/blob/19cb7e03b5665d75a4a6ff5e0639a1bb950ca7a2/paper/paper.bib), supplemented by the blockCV documentation.
- Valavi et al., blockCV [spatial blocks](https://github.com/rvalavi/blockCV/blob/51e6903fe652411248aa20937c80b122e5e12e09/R/cv_spatial.R), [buffers](https://github.com/rvalavi/blockCV/blob/51e6903fe652411248aa20937c80b122e5e12e09/R/cv_buffer.R) and [similarity diagnostics](https://github.com/rvalavi/blockCV/blob/51e6903fe652411248aa20937c80b122e5e12e09/R/cv_similarity.R). Compare nearest distances, retained training counts and predictor coverage. Adjacent blocks can share near neighbours. The package documents buffered leave-one-out. HydroMap buffers the union of sites in a held-out fold.
- [Assam arsenic study](https://doi.org/10.1029/2021GH000585), [authors’ GeoHealth companion](https://github.com/BNath12/GeoHealth-article/blob/ab1b0c371558a3dbb2c0c609748fd09b467544c4/README.md). The authors describe random and spatial checks and consistent broad risk zones. Those findings concern arsenic distributions. No performance numbers were transferred.
- [Groundwater isotope manuscript, China](https://github.com/jianwenzhao695-a11y/jhrs-groundwater-isotopes/blob/2e6b75c64fd57440d7461e9ff6aa09a19ea6855b/run_cv.py). The code varies block and buffer scales and records distances and training counts. This is an example of study design. Publication status and results were not established.

## Physics checks

- [pyGIMLi](https://github.com/gimli-org/gimli/blob/d089fd444b73a5de3ff92a1fa5f974f7fecc042a/pygimli/physics/ves/vesModelling.py#L112-L141) gives the four-electrode distance factor. In a symmetric array with L = AB/2 and b = MN/2, K = π(L² − b²)/(2b). For Wenner, L = 3a/2 and b = a/2 give K = 2πa. For Schlumberger, use the actual half-spacings. Imported apparent resistivity already includes K.
- [SimPEG layered DC](https://github.com/simpeg/simpeg/blob/82c5ff829f8363847b79b6b6d8e1abdefa9c9872/simpeg/electromagnetics/static/resistivity/simulation_1d.py#L22-L44) starts the transform at the bottom half-space. [VES Studio examples](https://github.com/Absadiq001/ves-studio/blob/dc420e012dc51068903f864251b257de1fc06e4f/app.py#L54-L80) corroborate layer ordering only. H means ρ₁ > ρ₂ < ρ₃, K means ρ₁ < ρ₂ > ρ₃, A increases and Q decreases. No preset values or lithology assignments were imported. [GeoSci.xyz](https://github.com/geoscixyz/em/blob/80f3c71cfa6ad4d3ee463a07a74309d2461099b2/content/physical_properties/electrical_conductivity/electrical_conductivity_factors.rst) explains the ambiguity from clay, salinity and saturation.
- [MODFLOW 6 NPF](https://github.com/MODFLOW-ORG/modflow6/blob/cf6a7de2dc95796a52e989f170f647243e672f3d/src/Model/GroundWaterFlow/gwf-npf.f90) documents harmonic averaging for cell connections. HydroMap uses equal square cells and harmonic face transmissivity. Check local residuals and the whole-domain balance. This is a convention check. No MODFLOW equivalence test is claimed.
- [Thomas Reimann, TU Dresden, confined Thiem model](https://github.com/gw-inux/Jupyter-Notebooks/blob/8c49d9bc359c9a27b8772331d9fce0b87619c78f/04_Basic_hydrogeology/Flow2well_Thiem_confined.py#L75-L77). Subtract the steady radial heads to eliminate the outer radius. The drawdown difference s(r₁) − s(r₂) = Q ln(r₂/r₁)/(2πT) is positive for extraction. [Enable the synthetic well](https://theabz.github.io/hydromap-ai/?well=on#flow). At the default Q = 60 m³/day and uniform T = 10 m²/day, comparing 7.5 m with 20 m gives 0.937 m analytically and 0.946 m on the grid. These are calculated synthetic values. Four cardinal samples per radius average the drawdown relative to the no-well solution. Finite cells and the rectangular boundary conditions explain why exact agreement is not expected. The comparison is suppressed near walls or for variable T.

## Retrieval and reuse

The hosted Firecrawl connector and key were unavailable. GitHub search located public material. The open-source [Firecrawl HTML-to-Markdown extractor](https://github.com/firecrawl/firecrawl/blob/8cb62dde9287c8a5dac1d81f2eede5147762936b/apps/api/src/lib/html-to-markdown.ts) ran locally on the GitHub-rendered README pages for openwashdata, blockCV, Assam and the China manuscript. We checked the original CSV, dictionary, bibliography and implementation files separately. The publisher pages were inaccessible from this environment. Only the two attributed observations datasets supply field values. Method notes paraphrase public documentation. No external code or extraction service runs in the browser.
