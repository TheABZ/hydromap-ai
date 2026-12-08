import numpy as np
import pytest
from physics import two_layer,invert_two_layer,flow,experiment
def test_uniform_resistivity(): assert np.allclose(two_layer([1,10,100],100,100,12),100)
def test_resistivity_limits():
    assert abs(two_layer(.01,100,400,10)-100)<.001
    assert abs(two_layer(1e5,100,400,10)-400)<.01
def test_invert_noiseless():
    a=np.geomspace(1,150,30);true=[90,650,12];p,r=invert_two_layer(a,two_layer(a,*true));assert np.allclose(p,true,rtol=.0001) and r<1e-6
def test_invalid():
    with pytest.raises(ValueError):two_layer(0,100,200,10)
def test_uniform_flow():
    h,d=flow(np.full((12,20),10.));x=(np.arange(20)+.5)/20
    assert np.max(abs(h-(20-10*x)))<1e-9 and abs(d['inflow_m3_day']-50)<1e-8
def test_flow_mass():
    *_,u,v=experiment();assert v['balance_abs_m3_day']<1e-8 and v['max_cell_residual_m3_day']<1e-8
def test_constant_head():
    h,d=flow(np.arange(1,61).reshape(6,10),left=5,right=5);assert np.allclose(h,5) and abs(d['inflow_m3_day'])<1e-8
