"""HydroMap AI: small-sample spatial regression and a separate synthetic physics experiment.
All observed results are secondary published pumping-test yields, not sustainable yield.
"""
import numpy as np
import pandas as pd
from scipy.spatial.distance import cdist
from sklearn.base import clone
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import make_pipeline
from sklearn.preprocessing import StandardScaler,OneHotEncoder
from sklearn.linear_model import Ridge
from sklearn.ensemble import RandomForestRegressor
from sklearn.model_selection import KFold,GroupKFold
from sklearn.metrics import mean_absolute_error,mean_squared_error,r2_score

FEATURES=['elevation_m','geology']
XY=['easting_m','northing_m']

def wenner(a,R):
    a,R=np.asarray(a,float),np.asarray(R,float)
    if np.any(~np.isfinite(a)) or np.any(~np.isfinite(R)) or np.any(a<=0) or np.any(R<=0): raise ValueError('Positive finite spacing and resistance required')
    return 2*np.pi*a*R

def dar_zarrouk(h,rho):
    h,rho=np.asarray(h,float),np.asarray(rho,float)
    if h.shape!=rho.shape or h.size==0 or np.any(~np.isfinite(h)) or np.any(~np.isfinite(rho)) or np.any(h<=0) or np.any(rho<=0): raise ValueError('Positive paired layers required')
    return float(np.sum(h/rho)),float(np.sum(h*rho))

def specific_capacity(q_ls,drawdown_m):
    q,s=np.asarray(q_ls,float),np.asarray(drawdown_m,float)
    if np.any(~np.isfinite(q)) or np.any(~np.isfinite(s)) or np.any(q<0) or np.any(s<=0): raise ValueError('Invalid discharge/drawdown')
    return 86.4*q/s

def load_data(path='data/ondo_table1.csv'):
    d=pd.read_csv(path)
    cols=XY+['elevation_m','yield_ls','drawdown_m']
    if d.id.duplicated().any() or not np.isfinite(d[cols].to_numpy(float)).all() or (d.yield_ls<=0).any() or (d.drawdown_m<=0).any(): raise ValueError('Invalid table')
    return d

def sites(d):
    """Collapse coincident coordinates; conflicting geology becomes unknown/mixed, not silently resolved."""
    return d.groupby(XY,as_index=False).agg(elevation_m=('elevation_m','mean'),yield_ls=('yield_ls','mean'),geology=('geology',lambda v:v.iloc[0] if v.nunique()==1 else 'MIXED'),n_records=('id','size'))

def blocks(d,km=15):
    if km<=0: raise ValueError('Positive block size')
    a=np.floor(d[XY].to_numpy()/(1000*km)).astype(int)
    return np.array([str(x)+':'+str(y) for x,y in a])

def idw(train_xy,train_y,test_xy,power=2):
    d=cdist(np.asarray(test_xy),np.asarray(train_xy)); y=np.asarray(train_y,float)
    if len(y)==0 or power<=0: raise ValueError('Invalid IDW inputs')
    out=[]
    for row in d:
        if (row==0).any(): out.append(y[row==0].mean())
        else:
            w=(row/row.min())**(-power);out.append(np.dot(w,y)/w.sum())
    return np.asarray(out)

def models():
    prep=ColumnTransformer([('numeric',StandardScaler(),['elevation_m']),('geo',OneHotEncoder(handle_unknown='ignore'),['geology'])])
    return {'ridge':make_pipeline(clone(prep),Ridge(alpha=2)), 'forest':make_pipeline(clone(prep),RandomForestRegressor(n_estimators=150,min_samples_leaf=3,max_features=1.,random_state=7,n_jobs=1))}

def score(y,p):
    return {'mae_ls':float(mean_absolute_error(y,p)), 'rmse_ls':float(np.sqrt(mean_squared_error(y,p))), 'r2':float(r2_score(y,p)), 'bias_ls':float(np.mean(p-y))}

def evaluate(d,scheme='spatial',km=15,buffer_km=0):
    """Out-of-fold predictions; pre-drilling covariates only. Fit preprocessing within each fold."""
    y=d.yield_ls.to_numpy(); xy=d[XY].to_numpy(); groups=blocks(d,km)
    if scheme=='spatial':
        splitter=GroupKFold(n_splits=min(5,len(np.unique(groups))));splits=splitter.split(d,y,groups)
    elif scheme=='random': splits=KFold(5,shuffle=True,random_state=42).split(d)
    else: raise ValueError('Unknown validation scheme')
    pred={k:np.full(len(d),np.nan) for k in ['mean','idw','ridge','forest']};folds=[]
    for k,(tr,te) in enumerate(splits):
        if buffer_km>0:
            tr=tr[cdist(xy[tr],xy[te]).min(axis=1)>=buffer_km*1000]
        if len(tr)<3: raise ValueError('Too few training sites after buffering')
        pred['mean'][te]=y[tr].mean();pred['idw'][te]=idw(xy[tr],y[tr],xy[te])
        for name,model in models().items():
            model.fit(d.iloc[tr][FEATURES],y[tr]);pred[name][te]=model.predict(d.iloc[te][FEATURES])
        folds.append({'fold':k,'train_n':len(tr),'test_n':len(te),'nearest_train_km':float(cdist(xy[tr],xy[te]).min()/1000),'train_groups':sorted(set(groups[tr])),'test_groups':sorted(set(groups[te]))})
    return {name:score(y,p) for name,p in pred.items()},pd.DataFrame(pred),folds

def bootstrap_spread(d,n=80,seed=9):
    """Site-bootstrap ridge spread at sampled covariates; not calibrated prediction intervals."""
    rng=np.random.default_rng(seed);p=[]
    for _ in range(n):
        i=rng.integers(0,len(d),len(d));m=models()['ridge'];m.fit(d.iloc[i][FEATURES],d.yield_ls.iloc[i]);p.append(m.predict(d[FEATURES]))
    return np.std(p,axis=0,ddof=1)

def synthetic(n=70,seed=11):
    """Conceptual basement landscape, arbitrary 0..1 coordinates; no real geographic meaning.
    Clay and saturation both lower electrical resistivity; clay reduces permeability.
    """
    if n<5: raise ValueError('Grid too small')
    rng=np.random.default_rng(seed); x,y=np.meshgrid(np.linspace(0,1,n),np.linspace(0,1,n))
    fracture=np.exp(-((x-.2-.6*y)/.085)**2)
    clay=np.exp(-((x-.72)**2+(y-.25)**2)/.025)
    h=5+23*np.exp(-((x-.5)**2+(y-.55)**2)/.12)+3*fracture
    sat=np.clip(.25+.48*fracture+.12*np.cos(2*np.pi*y),.08,.95)
    rho=600/(1+7*sat+12*clay)
    k=.1+4*fracture*(1-.9*clay)
    T=k*h*sat
    # Synthetic proxy only: independent noise, not observed yield and no claim of prediction.
    apparent_index=1/(1+rho/100)
    return dict(x=x,y=y,fracture=fracture,clay=clay,thickness_m=h,saturation=sat,resistivity_ohmm=rho,transmissivity_proxy=T,conductive_index=apparent_index,noise=rng.normal(0,.03,x.shape))
