"""Independent synthetic physics benchmarks; never a field-site model."""
import numpy as np
from scipy.sparse import lil_matrix
from scipy.sparse.linalg import spsolve
from scipy.optimize import least_squares

def two_layer(a,rho1,rho2,h,terms=300):
    """Wenner surface electrodes on two horizontal isotropic layers."""
    a=np.asarray(a,float)
    if np.any(~np.isfinite(a)) or np.any(a<=0) or not np.isfinite([rho1,rho2,h]).all() or min(rho1,rho2,h)<=0 or terms<1: raise ValueError('Positive finite parameters required')
    k=(rho2-rho1)/(rho2+rho1)
    n=np.arange(1,terms+1)
    z=2*h*n/a[...,None]
    return rho1*(1+4*np.sum(k**n*(1/np.sqrt(1+z*z)-1/np.sqrt(4+z*z)),axis=-1))

def invert_two_layer(a,rho,guess=(150,500,10)):
    """Log-residual least squares, bounds apply to synthetic experiment only."""
    a,rho=np.asarray(a,float),np.asarray(rho,float)
    if a.shape!=rho.shape or len(a)<4 or np.any(~np.isfinite(rho)) or np.any(rho<=0):raise ValueError('Invalid sounding')
    f=lambda x:np.log(two_layer(a,*np.exp(x)))-np.log(rho)
    fit=least_squares(f,np.log(guess),bounds=(np.log([10,10,.1]),np.log([5000,5000,200])),max_nfev=250)
    return np.exp(fit.x),float(np.sqrt(np.mean(fit.fun**2)))

def flow(T,Lx=200,Ly=100,left=20,right=10):
    """Cell-centered steady confined flow, isotropic T in m²/day, head m.
    Dirichlet west/east; no flux north/south. No wells, sources or recharge.
    """
    T=np.asarray(T,float)
    if T.ndim!=2 or min(T.shape)<2 or not np.isfinite(T).all() or np.any(T<=0) or min(Lx,Ly)<=0:raise ValueError('Invalid flow grid')
    ny,nx=T.shape;dx=Lx/nx;dy=Ly/ny
    A=lil_matrix((nx*ny,nx*ny));b=np.zeros(nx*ny)
    for j in range(ny):
        for i in range(nx):
            p=j*nx+i
            for jj,ii,ratio in [(j,i-1,dy/dx),(j,i+1,dy/dx),(j-1,i,dx/dy),(j+1,i,dx/dy)]:
                if 0<=jj<ny and 0<=ii<nx:
                    t=2*T[j,i]*T[jj,ii]/(T[j,i]+T[jj,ii]);g=t*ratio
                    A[p,p]+=g;A[p,jj*nx+ii]-=g
                elif ii==-1 or ii==nx:
                    g=2*T[j,i]*dy/dx;A[p,p]+=g;b[p]+=g*(left if ii==-1 else right)
    A=A.tocsr();H=spsolve(A,b).reshape(T.shape)
    qin=float(np.sum(2*T[:,0]*dy/dx*(left-H[:,0])))
    qout=float(np.sum(2*T[:,-1]*dy/dx*(H[:,-1]-right)))
    return H,dict(inflow_m3_day=qin,outflow_m3_day=qout,balance_abs_m3_day=abs(qin-qout),max_cell_residual_m3_day=float(np.max(np.abs(A@H.ravel()-b))))

def experiment():
    a=np.geomspace(1,150,30);truth=np.array([90.,650.,12.]);exact=two_layer(a,*truth);rng=np.random.default_rng(12)
    noisy=exact*np.exp(rng.normal(0,.025,len(a)));fit,rms=invert_two_layer(a,noisy)
    T=np.full((40,80),10.);H,uniform=flow(T)
    x=(np.arange(80)+.5)/80;uniform['max_head_error_m']=float(np.max(np.abs(H-(20-10*x))))
    uniform['analytical_flux_m3_day']=50.
    X,Y=np.meshgrid(x,(np.arange(40)+.5)/40);Th=10+50*np.exp(-((Y-.5-.15*np.sin(2*np.pi*X))/.085)**2)
    Th*=1-.85*np.exp(-((X-.6)**2+(Y-.3)**2)/.012)
    HH,hetero=flow(Th)
    return a,noisy,truth,fit,rms,Th,HH,uniform,hetero
