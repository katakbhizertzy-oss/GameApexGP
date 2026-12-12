import numpy as np, math
from trace import *
TS=np.arange(-45,45.001,0.25); I0=len(TS)//2
def resample_closed(x,z,step):
    X=np.c_[x,z]; D=np.r_[np.hypot(*np.diff(np.vstack([X,X[:1]]),axis=0).T)]; s=np.r_[0,np.cumsum(D)]; L=s[-1]
    n=int(round(L/step)); u=np.linspace(0,L,n,endpoint=False); Xc=np.vstack([X,X[:1]])
    return np.c_[np.interp(u,s,Xc[:,0]),np.interp(u,s,Xc[:,1])],L/n
def smooth_closed(a,sig):   # a: (n,k) closed, sig in samples
    n=len(a); k=int(max(1,sig*3)); w=np.exp(-0.5*(np.arange(-k,k+1)/sig)**2); w/=w.sum()
    ap=np.concatenate([a[-k:],a,a[:k]],axis=0); out=np.zeros_like(a,dtype=float)
    for j in range(a.shape[1]): out[:,j]=np.convolve(ap[:,j],w,mode='valid')
    return out
def tangents(Pc):
    d=np.roll(Pc,-1,axis=0)-np.roll(Pc,1,axis=0); return np.arctan2(d[:,0],d[:,1])
def section(R,p,psi,yref,gate=1.6):
    nx,nz=math.cos(psi),-math.sin(psi); xs=p[0]+nx*TS; zs=p[1]+nz*TS
    ok,h=R.at(xs,zs,yref,gate)
    for a,b in runs_of(~ok):
        if a>0 and b<len(TS)-1 and (b-a+1)<=4: ok[a:b+1]=True
    return runs_of(ok),h,(nx,nz)
def pass_edges(R,P,psi,yref0,seed,laps=2):
    """walk the closed polyline from seed for 'laps' laps carrying edge continuity; return lateral c, eL,eR (to centre after shift), y, flags"""
    n=len(P); res={}; Lw=Rw=None; Wp=None; yref=yref0; fl=0
    for k in range(n*laps):
        i=(seed+k)%n; p=P[i]; runs,h,(nx,nz)=section(R,p,psi[i],yref)
        if not runs: fl+=1; continue
        main=min(runs,key=lambda r:0 if r[0]<=I0<=r[1] else min(abs(r[0]-I0),abs(r[1]-I0)))
        a=TS[main[0]]-0.125; b=TS[main[1]]+0.125
        if Lw is None: Lt,Rt=b,a
        else:
            pl=(Lw[0]-p[0])*nx+(Lw[1]-p[1])*nz; pr=(Rw[0]-p[0])*nx+(Rw[1]-p[1])*nz
            ends=[TS[r[1]]+0.125 for r in runs]; sts=[TS[r[0]]-0.125 for r in runs]
            okw=(Wp is None) or abs((b-a)-Wp)<0.2*Wp
            if okw and abs(b-pl)<4 and abs(a-pr)<4: Lt,Rt=b,a
            else:
                cl=min(ends,key=lambda v:abs(v-pl)); cr=min(sts,key=lambda v:abs(v-pr))
                Lt=cl if abs(cl-pl)<1.5 else pl; Rt=cr if abs(cr-pr)<1.5 else pr; fl+=1
        c=0.5*(Lt+Rt); Wn=Lt-Rt; Wp=Wn if Wp is None else 0.92*Wp+0.08*Wn
        Lw=(p[0]+nx*Lt,p[1]+nz*Lt); Rw=(p[0]+nx*Rt,p[1]+nz*Rt)
        j=int(round(np.clip((c+45)/0.25,0,len(TS)-1))); yv=h[j]; 
        if yv>SENT+1 and abs(yv-yref)<3: yref=float(yv)
        res[i]=(c,Lt-c,c-Rt,yref)
    return res,fl
def refine(R,Gx,Gz,seed_xz,iters=4,step=2.0,clamp=6.0):
    P,ds=resample_closed(Gx,Gz,step); n=len(P)
    P=smooth_closed(P,2.0); psi=tangents(P); best=None
    lo,hi=R.layers(P[:,0],P[:,1])
    for i in range(0,n,3):
        if lo[i]<=SENT+1: continue
        runs,h,_=section(R,P[i],psi[i],float(lo[i]))
        m=[r for r in runs if r[0]<=I0<=r[1]]
        if m:
            w=(m[0][1]-m[0][0])*0.25
            if 9<=w<=16 and (best is None or abs(w-12)<best[0]): best=(abs(w-12),i)
    seed=best[1] if best else int(np.argmax(lo>SENT+1)); yref=float(lo[seed]); print(' seed',seed,'yref',yref)
    for it in range(iters):
        P=smooth_closed(P,2.0); psi=tangents(P)
        res,fl=pass_edges(R,P,psi,yref,seed)
        c=np.zeros(n); 
        for i,(cc,_,_,_) in res.items(): c[i]=cc
        c=np.clip(c,-clamp,clamp); N=np.c_[np.cos(psi),-np.sin(psi)]
        P=P+N*c[:,None]; print(' iter',it,'flags',fl,'|c| mean %.2f max %.2f'%(np.abs(c).mean(),np.abs(c).max()))
    P=smooth_closed(P,1.5); psi=tangents(P); res,fl=pass_edges(R,P,psi,yref,seed)
    out=np.zeros((n,5)); 
    for i,(cc,l,r,y) in res.items(): out[i]=(cc,l,r,y,1)
    return P,psi,out,ds,seed
