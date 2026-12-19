import numpy as np
import pytest
from physics import two_layer, invert_two_layer, flow, experiment


def test_uniform_resistivity():
    assert np.allclose(two_layer([1, 10, 100], 100, 100, 12), 100)


def test_resistivity_limits():
    assert abs(two_layer(0.01, 100, 400, 10) - 100) < 0.001
    assert abs(two_layer(1e5, 100, 400, 10) - 400) < 0.01


def test_invert_noiseless():
    a = np.geomspace(1, 150, 30)
    true = [90, 650, 12]
    p, r = invert_two_layer(a, two_layer(a, *true))
    assert np.allclose(p, true, rtol=0.0001) and r < 1e-6


def test_invalid():
    with pytest.raises(ValueError):
        two_layer(0, 100, 200, 10)


def test_uniform_flow():
    h, d = flow(np.full((12, 20), 10.0))
    x = (np.arange(20) + 0.5) / 20
    assert np.max(abs(h - (20 - 10 * x))) < 1e-9 and abs(d["inflow_m3_day"] - 50) < 1e-8


def test_flow_mass():
    *_, u, v = experiment()
    assert v["balance_abs_m3_day"] < 1e-8 and v["max_cell_residual_m3_day"] < 1e-8


def test_constant_head():
    h, d = flow(np.arange(1, 61).reshape(6, 10), left=5, right=5)
    assert np.allclose(h, 5) and abs(d["inflow_m3_day"]) < 1e-8


@pytest.mark.parametrize(
    "top,base,expected", [(5000, 10, 10.00000778), (10, 5000, 4421.01412)]
)
def test_contrast(top, base, expected):
    assert two_layer(150, top, base, 0.1) == pytest.approx(expected, rel=1e-8)
    assert two_layer(1e200, top, base, 1) == pytest.approx(base)
    with pytest.warns(RuntimeWarning), pytest.raises(ValueError):
        two_layer(150, top, base, 0.1, terms=300)


@pytest.mark.parametrize("top,base", [(100, 400), (400, 100)])
def test_independent_hankel(top, base):
    # Two-layer transform recursion and J0 potential differences, independent of images.
    from scipy.special import j0
    from scipy.integrate import quad

    a, h = 12, 5

    def correction(w):
        t = np.tanh(w * h)
        return ((base + top * t) / (1 + t * base / top) - top) * (
            j0(w * a) - j0(2 * w * a)
        )

    assert two_layer(a, top, base, h) == pytest.approx(
        top + 2 * a * quad(correction, 0, 8)[0], rel=1e-9
    )


@pytest.mark.parametrize(
    "kw", [dict(left=np.nan), dict(right=np.inf), dict(Lx=np.inf), dict(Ly=np.nan)]
)
def test_bad_grid(kw):
    with pytest.raises(ValueError):
        flow(np.ones((4, 5)), **kw)


def test_reversal_and_interface():
    _, d = flow(np.tile([10.0, 20.0], (3, 1)), left=10, right=20)
    assert d["inflow_m3_day"] == pytest.approx(-1000 / 15)
    with pytest.raises(ValueError):
        flow([[1, 2], [1, np.nan]])


def test_diagnostics():
    with pytest.raises(ValueError):
        invert_two_layer([1] * 5, [2] * 5)
    with pytest.raises(ValueError):
        two_layer(1, 1, 2, 1, 1.5)
    _, _, d = invert_two_layer([1, 2, 3, 4], [100] * 4, (100, 100, 1), diagnostics=True)
    assert d["warnings"] and d["distinct"] == 4
