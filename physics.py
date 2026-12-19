"""Independent synthetic physics benchmarks; never a field-site model."""

import warnings
import numpy as np
from scipy.sparse import lil_matrix
from scipy.sparse.linalg import MatrixRankWarning, spsolve
from scipy.optimize import least_squares


def two_layer(a, rho1, rho2, h, terms=50000):
    """Adaptive Wenner response. terms caps work. Never return an unconverged sum."""
    a = np.asarray(a, float)
    if (
        not 1 <= a.size <= 512
        or a.ndim > 1
        or not np.isfinite(a).all()
        or (a <= 0).any()
        or not np.isfinite([rho1, rho2, h]).all()
        or min(rho1, rho2, h) <= 0
    ):
        raise ValueError("Positive finite spacing and layer parameters required")
    if (
        isinstance(terms, bool)
        or not isinstance(terms, (int, np.integer))
        or not 1 <= terms <= 100000
    ):
        raise ValueError("Invalid series limit")
    ratio = min(rho1, rho2) / max(rho1, rho2)
    k = np.copysign((1 - ratio) / (1 + ratio), rho2 - rho1)
    if abs(k) >= 1:
        raise ValueError("Unresolvable contrast")
    acc = np.zeros_like(a)
    with np.errstate(over="ignore", under="ignore"):
        for start in range(1, terms + 1, 128):
            stop = min(start + 128, terms + 1)
            n = np.arange(start, stop + 1)
            z = (h / a[..., None]) * (2 * n)
            u = np.hypot(1, z)
            v = np.hypot(2, z)
            # D decreases. First omitted term bounds an alternating tail.
            part = (k**n) * (3 / u / v / (u + v))
            acc += np.sum(part[..., :-1], axis=-1)
            tail = 4 * abs(part[..., -1]) / (1 - k if k > 0 else 1)
            result = 1 + 4 * acc
            if np.all(tail <= 1e-13 * abs(result)):
                rho = rho1 * result
                if not np.isfinite(rho).all() or np.any(rho <= 0):
                    raise ValueError("Unrepresentable resistivity")
                return rho
    warnings.warn("Wenner series did not converge", RuntimeWarning, stacklevel=2)
    raise ValueError("Series limit reached before convergence")


def invert_two_layer(a, rho, guess=(150, 500, 10), *, diagnostics=False):
    """Return parameters and log RMS, optionally including fit diagnostics."""
    a, rho, guess = map(lambda v: np.asarray(v, float), (a, rho, guess))
    if (
        a.ndim != 1
        or a.shape != rho.shape
        or not 4 <= a.size <= 512
        or np.unique(a).size < 4
        or not np.isfinite([a, rho]).all()
        or np.any(a <= 0)
        or np.any(rho <= 0)
    ):
        raise ValueError(
            "Require at least four distinct positive finite spacings and matched readings"
        )
    low, high = np.log([[10, 10, 0.1], [5000, 5000, 200]])
    if (
        guess.shape != (3,)
        or not np.isfinite(guess).all()
        or np.any(guess < [10, 10, 0.1])
        or np.any(guess > [5000, 5000, 200])
    ):
        raise ValueError("Invalid starting model")
    fit = least_squares(
        lambda x: np.log(two_layer(a, *np.exp(x))) - np.log(rho),
        np.log(guess),
        bounds=(low, high),
        max_nfev=250,
    )
    params = np.exp(fit.x)
    hits = (np.minimum(abs(fit.x - low), abs(fit.x - high)) < 1e-5).tolist()
    notes = []
    if not fit.success:
        notes.append("Optimizer did not converge")
    if any(hits):
        notes.append("Parameter at bound")
    if abs(fit.x[0] - fit.x[1]) < 0.001 or np.linalg.cond(fit.jac) > 1e5:
        notes.append("Weak contrast or sensitivity. Layer parameters unresolved")
    info = dict(
        distinct=int(np.unique(a).size),
        converged=bool(fit.success),
        boundary_hits=hits,
        warnings=notes,
    )
    result = params, float(np.sqrt(np.mean(fit.fun**2)))
    if diagnostics:
        return *result, info
    if not fit.success:
        raise ValueError(notes[0])
    if notes:
        warnings.warn(" / ".join(notes), RuntimeWarning, stacklevel=2)
    return result


def flow(T, Lx=200, Ly=100, left=20, right=10):
    """Cell-centered steady confined flow, isotropic T in m²/day, head m.
    Both boundary rates are signed positive eastward, negative on reversal.
    Dirichlet west/east; no flux north/south. No wells, sources or recharge.
    """
    T = np.asarray(T, float)
    if (
        not np.isfinite([Lx, Ly, left, right]).all()
        or T.size > 65536
        or T.ndim != 2
        or min(T.shape) < 2
        or not np.isfinite(T).all()
        or np.any(T <= 0)
        or min(Lx, Ly) <= 0
    ):
        raise ValueError("Invalid flow grid")
    ny, nx = T.shape
    dx = Lx / nx
    dy = Ly / ny
    if min(dx, dy) <= 0 or not np.isfinite([dy / dx, dx / dy]).all():
        raise ValueError("Invalid cell dimensions")
    A = lil_matrix((nx * ny, nx * ny))
    b = np.zeros(nx * ny)
    for j in range(ny):
        for i in range(nx):
            p = j * nx + i
            for jj, ii, ratio in [
                (j, i - 1, dy / dx),
                (j, i + 1, dy / dx),
                (j - 1, i, dx / dy),
                (j + 1, i, dx / dy),
            ]:
                if 0 <= jj < ny and 0 <= ii < nx:
                    lo, hi = sorted((T[j, i], T[jj, ii]))
                    t = lo * (2 / (1 + lo / hi))
                    g = t * ratio
                    A[p, p] += g
                    A[p, jj * nx + ii] -= g
                elif ii == -1 or ii == nx:
                    g = 2 * T[j, i] * dy / dx
                    A[p, p] += g
                    b[p] += g * (left if ii == -1 else right)
    A = A.tocsr()
    if not np.isfinite(A.data).all() or not np.isfinite(b).all():
        raise ValueError("Invalid conductance")
    with warnings.catch_warnings():
        warnings.simplefilter("error", MatrixRankWarning)
        try:
            H = spsolve(A, b).reshape(T.shape)
        except MatrixRankWarning as exc:
            raise ValueError("Singular flow system") from exc
    qin = float(np.sum(2 * T[:, 0] * dy / dx * (left - H[:, 0])))
    qout = float(np.sum(2 * T[:, -1] * dy / dx * (H[:, -1] - right)))
    err = np.max(np.abs(A @ H.ravel() - b))
    if not np.isfinite([qin, qout, err]).all() or err > 1e-9 * max(1, np.max(abs(b))):
        raise ValueError("Unreliable flow solution")
    if not np.isfinite(qin - qout) or abs(qin - qout) > 1e-8 * max(
        1, abs(qin), abs(qout)
    ):
        raise ValueError("Boundary flux imbalance")
    return H, dict(
        inflow_m3_day=qin,
        outflow_m3_day=qout,
        balance_abs_m3_day=abs(qin - qout),
        max_cell_residual_m3_day=float(err),
    )


def experiment():
    a = np.geomspace(1, 150, 30)
    truth = np.array([90.0, 650.0, 12.0])
    exact = two_layer(a, *truth)
    rng = np.random.default_rng(12)
    noisy = exact * np.exp(rng.normal(0, 0.025, len(a)))
    fit, rms = invert_two_layer(a, noisy)
    T = np.full((40, 80), 10.0)
    H, uniform = flow(T)
    x = (np.arange(80) + 0.5) / 80
    uniform["max_head_error_m"] = float(np.max(np.abs(H - (20 - 10 * x))))
    uniform["analytical_flux_m3_day"] = 50.0
    X, Y = np.meshgrid(x, (np.arange(40) + 0.5) / 40)
    Th = 10 + 50 * np.exp(-(((Y - 0.5 - 0.15 * np.sin(2 * np.pi * X)) / 0.085) ** 2))
    Th *= 1 - 0.85 * np.exp(-((X - 0.6) ** 2 + (Y - 0.3) ** 2) / 0.012)
    HH, hetero = flow(Th)
    return a, noisy, truth, fit, rms, Th, HH, uniform, hetero
