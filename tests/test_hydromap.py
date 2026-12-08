import numpy as np
import pytest
from hydromap import *
def test_wenner(): assert np.isclose(wenner(10,2),40*np.pi)
def test_wenner_invalid():
    with pytest.raises(ValueError): wenner(0,1)
def test_layers(): assert np.allclose(dar_zarrouk([5,10],[100,50]),(.25,1000))
def test_layers_invalid():
    with pytest.raises(ValueError): dar_zarrouk([1],[0])
def test_capacity(): assert np.isclose(specific_capacity(1,2),43.2)
def test_capacity_invalid():
    with pytest.raises(ValueError): specific_capacity(1,0)
def test_data():
    d=load_data();assert len(d)==37 and d.yield_ls.min()==.4 and d.yield_ls.max()==2.98
def test_duplicate():
    s=sites(load_data());assert len(s)==36 and s.n_records.max()==2 and s.loc[s.n_records==2,'geology'].iloc[0]=='MIXED'
def test_idw_exact(): assert idw([[0,0],[1,0]],[2,4],[[0,0]])[0]==2
def test_idw_midpoint(): assert np.isclose(idw([[0,0],[2,0]],[2,4],[[1,0]])[0],3)
def test_spatial():
    d=sites(load_data());m,p,folds=evaluate(d,'spatial',15,2)
    assert np.isfinite(p).all().all() and len(p)==36
    assert all(not set(f['train_groups'])&set(f['test_groups']) and f['nearest_train_km']>=2 for f in folds)
def test_random():
    m,p,f=evaluate(sites(load_data()),'random');assert np.isfinite(p).all().all()
def test_synthetic():
    a=synthetic();b=synthetic();assert np.array_equal(a['resistivity_ohmm'],b['resistivity_ohmm']) and np.all(a['transmissivity_proxy']>0)
def test_bootstrap(): assert np.all(bootstrap_spread(sites(load_data()),n=4)>=0)
