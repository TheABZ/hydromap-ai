# Numerical methods and verification

## Observed discharge

The raw source and exclusions are documented in [DATA_SOURCES.md](DATA_SOURCES.md). Keep the reported grid in metres. The true CRS is unknown. Flag screen length exceeding total depth (28) and elevation differences above 50 m within 20 m horizontally (4 and 5). These are review rules. No observation is changed or dropped by a flag. Average exact coordinate duplicates and assign the smallest source ID with an S prefix. Rows 8 and 18 become S8, MIXED geology and 1.255 L/s.

Following [Roberts et al. (2017)](https://doi.org/10.1111/ecog.02881), use validation geometry appropriate to the transfer question. Compare shuffled five-fold CV with grouped square blocks anchored at the reported grid origin. In the buffered case remove training sites within 2,000 m of **any** held-out site. Sites exactly on the threshold remain eligible. This combines grouping with exclusion, unlike buffered leave-one-out. See [blockCV spatial partitioning](https://github.com/rvalavi/blockCV/blob/51e6903/R/cv_spatial.R) and [buffer rules](https://github.com/rvalavi/blockCV/blob/51e6903/R/cv_buffer.R). The chosen widths are sensitivity cases. They do not establish an autocorrelation range or guarantee geographically independent samples.

Use one held-out estimate per site. Pooled R² compares squared error against the global mean. The fold training mean is a separate predictor. Report undefined R² for constant targets. IDW normalizes inverse-square distances by the minimum distance and averages exact matches. Regression uses training-fold scaling and one-hot encoding of elevation and geology respectively. The ridge SD summarizes fit variability under 80 site resamples. It omits residual noise and spatial dependence. Specific capacity C = 86.4 Q/s converts L/s to m³/day before division by drawdown in metres.

## Two-layer earth

For four equally spaced surface electrodes, apparent resistivity is 2πaR. The image solution for horizontal isotropic layers uses k = (ρ₂ − ρ₁)/(ρ₂ + ρ₁), z = 2nh/a, u = √(1 + z²), v = √(4 + z²).

```text
ρₐ / ρ₁ = 1 + 4 Σ kⁿ Dₙ,   n ≥ 1
Dₙ = 1/u − 1/v = 3 / [u v (u + v)]
```

The second form avoids cancellation. Dₙ decreases to zero. For k < 0 the first omitted magnitude bounds the alternating tail. For k ≥ 0 divide it by 1 − k for a geometric bound. Both implementations require the bound on normalized response to be within 10⁻¹³ of the current response magnitude. The default cap is 50,000 terms. Exceeding it fails the calculation. This bounds truncation, not roundoff. The shallow limit is ρ₁. At very large spacing Dₙ tends to 1/2, giving ρ₁(1 + k)/(1 − k) = ρ₂.

As a separate check, `test_independent_hankel` integrates the difference between two Bessel J₀ kernels against the layered resistivity transform after subtracting the upper half-space. The recursion follows [SimPEG’s layered potential](https://github.com/simpeg/simpeg/blob/82c5ff8/simpeg/electromagnetics/static/resistivity/simulation_1d.py). This uses quadrature rather than the image sum. At spacing 150 m and thickness 0.1 m the 5,000/10 and 10/5,000 Ω·m regression cases give about 10.000008 and 4,421.014120 Ω·m respectively.

The Python reference uses SciPy bounded least squares. The browser uses a damped Gauss–Newton step with projected bounds in log space. Both use log residuals, positive measurements and four or more distinct spacings. Convergence only describes the local optimization. Warnings cover bounds and weak sensitivity. Python uses a Jacobian condition threshold and the browser checks orthogonalized Jacobian columns. In homogeneous earth interface depth is unresolved. The noisy demonstration uses the same seeded samples in both runtimes. Dar Zarrouk sums include only layers of finite thickness.

## Confined flow

For ∇·(T∇H) = 0, integrate the balance over rectangular cells. Internal conductance is the harmonic mean of transmissivities times face length divided by centre distance. Fixed west and east heads act at half-cell distance. The other faces have zero external flow. See [USGS MODFLOW 6](https://pubs.usgs.gov/publication/tm6A55) and the [NPF implementation](https://github.com/MODFLOW-ORG/modflow6/blob/cf6a7de/src/Model/GroundWaterFlow/gwf-npf.f90). HydroMap implements its own restricted solver.

Both west and east boundary rates use a positive eastward convention. The legacy Python keys `inflow_m3_day` and `outflow_m3_day` denote west and east respectively, including for reversal. Absolute imbalance is |Qwest − Qeast|. Uniform T gives Q = T Ly (Hwest − Heast)/Lx = 50 m³/day for 10 m²/day, 200 × 100 m and 20/10 m heads. Python solves the sparse system directly. The browser uses preconditioned conjugate gradients, recomputes the residual, and requires both maximum cell error and global imbalance below 10⁻⁸ m³/day on its 80 × 40 domain. The synthetic ambiguity proxy has no role in this solution.

## Reproduction contract

[manifest.json](docs/data/manifest.json) records inputs, versions, seeds and SHA-256 digests. New fold IDs are one-based throughout the workbench and generated outputs. Historical [examples](examples/) preserve the original zero-based summaries and fixed-series physics run. Last digits in current synthetic diagnostics can differ. Never refresh a baseline solely to silence a test failure.

The Node suite checks input hashes, every partition and prediction key, reference metrics within 10⁻¹⁰, sampled conceptual fields, fitted curves and hydraulic heads. The [December 2026 manuscript (PDF)](docs/hydromap-ai-manuscript.pdf) reports the results. The [earlier draft](MANUSCRIPT.md#earlier-markdown-draft) describes the original experiment design. The scientific scope excludes site selection, aquifer reserve estimation, recharge and transient pumping.

## Additional browser experiments

### Survey validation

The Ondo reference partitions and fits remain frozen. For imported surveys, use a single projected metre grid. Group identical numeric (x, y) pairs before assigning folds. Compute the arithmetic mean of discharge and average available elevations at each site. Conflicting geology labels become MIXED. The raw table retains every measurement. Drawdown, when present, must be positive. Capacity is computed per test and a screen longer than total depth is flagged without removing the record.

Set the block width to one quarter of the larger coordinate range, anchored at minimum x and y. Assign sites by floor division. Use the smaller of five or the number of occupied blocks for all designs. A deterministic shuffle (seed 42) breaks ties before whole groups are placed largest first into the least populated fold. Each site is its own group for random CV. Spatial CV keeps blocks intact. Buffered CV uses the same test blocks and excludes training locations strictly closer than one third of the width to any test site. If necessary, cap this common radius at the smallest across folds of the greatest nearest-test distance among candidate training sites. This keeps at least one training site in every fold. The map reports the actual distances. Inspect the counts, especially if a buffer removes no sites.

The Alluvial Basin and Fractured Ridge benchmarks use the same 60 paired locations and small deterministic fluctuations. One field uses a broad Gaussian basin, the other a narrow diagonal Gaussian ridge. These illustrative fields and block widths are independent of the Ondo geology and cannot establish an optimal separation distance.

### Sensitivity to grid placement

A cluster near a grid boundary may be split between folds. Following the [blockCV guidance on offsets](https://github.com/rvalavi/blockCV/blob/51e6903fe652411248aa20937c80b122e5e12e09/R/cv_spatial.R#L25-L35), the optional check rebuilds blocks at four origins relative to the minimum coordinates. Shift east, north, both or neither by half a block. Sort sites by easting then northing, assign each coordinate to floor((coordinate − origin) / width), then apply the seeded group assignment above. Hold the number of folds fixed at the smaller of five and the minimum occupied block count across all four grids. Hold the requested exclusion distance fixed. Flag any layout with an empty training fold as unavailable. The CSV includes training counts, exclusions and the nearest training distance for each held-out prediction.

On 36 Ondo sites with 15,000 m blocks and a 2,000 m buffer, this experiment gives the following pooled scores. Regrouping also changes the allocation of blocks to folds. The published reference uses its own origin and partition.

| Grid shift | IDW RMSE (L/s) | Training mean RMSE (L/s) | IDW R² |
| --- | ---: | ---: | ---: |
| None | 0.91488 | 0.89776 | −0.495 |
| East | 0.85896 | 0.88755 | −0.318 |
| North | 0.90699 | 0.90694 | −0.469 |
| Both | 0.86425 | 0.88782 | −0.334 |

The north shift is effectively a tie. IDW beats the fold training mean in two placements yet fails to beat the global mean in all four. These layouts reuse the same observations. Their spread describes sensitivity and cannot establish confidence bounds. Choose the width and buffer for the intended prediction problem before inspecting the scores.

### Electrode geometry and layered resistivity

Let p and q be the near and far current-to-potential electrode offsets. The geometric factor is πpq/(q − p). Wenner uses p = a and q = 2a. For a symmetric Schlumberger array use L = AB/2 and l = MN/2, with p = L − l, q = L + l. The two-column importer assumes one fixed l/L for all rows. The two-layer series uses each offset pair in the image potential difference. For the synthetic Schlumberger example, apply the original multiplicative noise factors to freshly calculated Schlumberger responses at the reference spacings.

For changing electrode layouts, supply paired L and l in metres as `spacing` and `mn2`, following the half-spacing convention of [pyGIMLi VES](https://github.com/gimli-org/gimli/blob/d089fd444b73a5de3ff92a1fa5f974f7fecc042a/pygimli/physics/ves/vesModelling.py#L89-L138). Each reading uses its own factor K = π(L² − l²)/(2l) and offsets in both solvers. Input ρₐ already includes the geometric correction. The plot shows predictions at sampled geometries only, including repeated L with different l.

For three horizontal isotropic layers, start with the basement transform R = ρ₃. For layers i = 2 then 1, with t = tanh(λhᵢ), update R = ρᵢ(R + ρᵢt)/(ρᵢ + Rt). The surface response is pq/(q − p) times the integral of R(λ)[J₀(λp) − J₀(λq)] over nonnegative wavenumber λ. The browser samples each radial potential on a logarithmic grid. The committed J₀ weights come from the Fourier transform of the log kernel, using the Mellin identity for J₀ at 1 + iω. Reproduce them with `python scripts/hankel_filter.py` in the reference environment. Tests compare merged layers against the adaptive image solver and distinct layers against independent SciPy quadrature. Fixed-geometry curves are sampled at 81 log-spaced points. CSV residuals and inversion use the measurement spacings.

H denotes ρ₁ > ρ₂ < ρ₃, K denotes ρ₁ < ρ₂ > ρ₃, A increases and Q decreases. Equal adjacent resistivities merge interfaces. Layer ordering alone does not guarantee a visible extremum within the measured range. Only the two-layer model is inverted.

### Measurement uncertainty and inversion

For independent errors, use the [inverse standard deviation weighting in SimPEG](https://github.com/simpeg/simpeg/blob/82c5ff829f8363847b79b6b6d8e1abdefa9c9872/simpeg/data_misfit.py#L174-L188) in natural log space. Write eᵢ = ln(modelᵢ / observationᵢ). The two-layer solver minimizes Σ(eᵢ / σᵢ)² when all readings have a supplied `sigma_log` between 10⁻⁶ and 2. Otherwise omit the column to minimize Σeᵢ². Internally, divide the inverse standard deviations by their RMS to keep damping stable under common changes of scale. Report raw RMS(e) and, when applicable, RMS(e/σ) without rescaling, both over N readings. Whiskers show observation × exp(±σ). The ±2 guides are for review only. Correlated errors, model inadequacy and parameter uncertainty are outside this diagnostic.

The two [example soundings](docs/examples/) use a synthetic 90 Ω·m layer 12 m thick over a 650 Ω·m basement. The reading at 24 m has an intentionally larger perturbation and assigned σ = 0.15, compared with 0.025 elsewhere. On all ten Schlumberger rows, an independent SciPy `least_squares` check used physical parameters starting at (150, 500, 10) and directly summed 400 image terms per reading. For k = (ρ₂ − ρ₁)/(ρ₂ + ρ₁), each term inside the sum is kⁿ times [1/hypot(p, 2nh) − 1/hypot(q, 2nh)]. Multiply the sum by 2pq/(q − p), add one and multiply by ρ₁. This fixed truncation applies to this check only.

| Fit | ρ₁ (Ω·m) | ρ₂ (Ω·m) | h (m) | Raw log RMS |
| --- | ---: | ---: | ---: | ---: |
| Equal weight | 89.9674 | 620.0728 | 10.93836 | 0.05013 |
| Supplied σ | 90.3451 | 653.2920 | 12.03090 | 0.05873 |

The weighted fit has standardized RMS 0.77684. It improves thickness recovery in this designed example despite the higher raw error. Field results depend on how well the supplied uncertainties describe measurement error. The [regression tests](tests/web/field.test.mjs) check both fits and invariance to common rescaling of σ.

### Well and flux convention

The well subtracts Q (m³/day) from the right-hand side of its containing cell. Positive Q extracts and negative Q injects. Coordinates increase east and north from the southwest corner. The signed imbalance is west − east − Q, reported as an absolute value. The same local and global residual tolerances apply to both well and reference solutions. The drawdown field equals unpumped head minus pumped head. Cell heads cannot resolve a well radius, skin or well losses.

For each axis, average the two signed face rates and divide by the face width to obtain depth-integrated Darcy flux −T∇H in m²/day. The display compresses arrow lengths. The CSV contains both components at full precision. Sealed boundary faces have zero normal rate. Equipotentials use marching squares with bilinear saddle resolution so closed depressions and mounds can have multiple crossings per grid row.
