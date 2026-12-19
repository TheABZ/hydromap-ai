import numpy as np
import pytest
from hydromap import *


def test_wenner():
    assert np.isclose(wenner(10, 2), 40 * np.pi)


def test_wenner_invalid():
    with pytest.raises(ValueError):
        wenner(0, 1)


def test_layers():
    assert np.allclose(dar_zarrouk([5, 10], [100, 50]), (0.25, 1000))


def test_layers_invalid():
    with pytest.raises(ValueError):
        dar_zarrouk([1], [0])


def test_capacity():
    assert np.isclose(specific_capacity(1, 2), 43.2)


def test_capacity_invalid():
    with pytest.raises(ValueError):
        specific_capacity(1, 0)


def test_data():
    d = load_data()
    assert len(d) == 37 and d.yield_ls.min() == 0.4 and d.yield_ls.max() == 2.98


def test_duplicate():
    s = sites(load_data())
    assert (
        len(s) == 36
        and s.n_records.max() == 2
        and s.loc[s.n_records == 2, "geology"].iloc[0] == "MIXED"
    )


def test_idw_exact():
    assert idw([[0, 0], [1, 0]], [2, 4], [[0, 0]])[0] == 2


def test_idw_midpoint():
    assert np.isclose(idw([[0, 0], [2, 0]], [2, 4], [[1, 0]])[0], 3)


def test_spatial():
    d = sites(load_data())
    m, p, folds = evaluate(d, "spatial", 15, 2)
    assert np.isfinite(p).all().all() and len(p) == 36
    assert all(
        not set(f["train_groups"]) & set(f["test_groups"])
        and f["nearest_train_km"] >= 2
        for f in folds
    )


def test_random():
    m, p, f = evaluate(sites(load_data()), "random")
    assert np.isfinite(p).all().all()


def test_synthetic():
    a = synthetic()
    b = synthetic()
    assert np.array_equal(a["resistivity_ohmm"], b["resistivity_ohmm"]) and np.all(
        a["transmissivity_proxy"] > 0
    )


def test_bootstrap():
    assert np.all(bootstrap_spread(sites(load_data()), n=4) >= 0)


@pytest.mark.parametrize(
    "change",
    [
        lambda d: d.head(0),
        lambda d: d.drop(columns="geology"),
        lambda d: d.assign(id=np.nan),
        lambda d: d.assign(geology=" "),
    ],
)
def test_schema(change):
    from io import StringIO

    with pytest.raises(ValueError):
        load_data(StringIO(change(load_data()).to_csv(index=False)))


def test_quality_and_stable_sites():
    d = load_data()
    assert [i for i, f in enumerate(quality_flags(d), 1) if f] == [4, 5, 28]
    assert sites(d).equals(sites(d.iloc[::-1]))


@pytest.mark.parametrize(
    "call",
    [
        lambda d: evaluate(d, buffer_km=-1),
        lambda d: evaluate(d, km=1000),
        lambda d: blocks(d, np.nan),
        lambda d: bootstrap_spread(d, 1),
        lambda d: evaluate(load_data(), "random"),
        lambda d: idw([[0, 1]], [1, 2], [[0, 1]]),
        lambda d: idw([[0, 1]], [2], [[0, np.nan]]),
    ],
)
def test_invalid_validation(call):
    with pytest.raises(ValueError):
        call(sites(load_data()))


def test_constant_score():
    assert score([2, 2], [3, 4])["r2"] is None
    with pytest.raises(ValueError):
        score([[2], [2]], [2, 2])
