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

The Node suite checks input hashes, every partition and prediction key, reference metrics within 10⁻¹⁰, sampled conceptual fields, fitted curves and hydraulic heads. The [manuscript](MANUSCRIPT.md) provides the original experiment design. The scientific scope excludes site selection, aquifer reserve estimation, recharge and transient pumping.
