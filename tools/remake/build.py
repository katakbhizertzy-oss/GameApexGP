import numpy as np, math, cv2, json
from scipy.spatial import cKDTree
from route3d import *
from loop import *
from refine import resample_closed,smooth_closed,tangents,section,TS,I0
def subdivide(T,maxe,cap=3_000_000):
    out=[];cur=T
    for _ in range(8):
        e=np.stack([np.linalg.norm(cur[:,1]-cur[:,0],axis=1),np.linalg.norm(cur[:,2]-cur[:,1],axis=1),np.linalg.norm(cur[:,0]-cur[:,2],axis=1)],1).max(1)
        big=e>maxe; out.append(cur[~big]); cur=cur[big]
        if len(cur)==0: break
        a,b,c=cur[:,0],cur[:,1],cur[:,2]; ab=(a+b)/2;bc=(b+c)/2;ca=(c+a)/2
        cur=np.concatenate([np.stack([a,ab,ca],1),np.stack([ab,b,bc],1),np.stack([ca,bc,c],1),np.stack([ab,bc,ca],1)])
        if sum(len(o) for o in out)+len(cur)>cap: break
    out.append(cur); return np.concatenate(out)
def flatTris(P,exclude,ny_min,near=None,maxe=10):
    """triangles (world) of non-excluded materials, filtered to corridor"""
    out=[]
    for m,V,F,mi in P:
        if m in exclude: continue
        t=V[F]; n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); nn=np.linalg.norm(n,axis=1)+1e-12; ny=np.abs(n[:,1])/nn
        k=ny>ny_min
        if not k.any(): continue
        t=t[k]
        if near is not None:
            lo_,hi_=near
            bb_lo=t[:,:,[0,2]].min(1); bb_hi=t[:,:,[0,2]].max(1)
            t=t[(bb_hi[:,0]>lo_[0])&(bb_lo[:,0]<hi_[0])&(bb_hi[:,1]>lo_[1])&(bb_lo[:,1]<hi_[1])]
        out.append(t)
    return np.concatenate(out) if out else np.zeros((0,3,3),np.float32)
def wall_points(P,near,tree,rad,minh=0.45,step=0.4):
    pts=[]
    for m,V,F,mi in P:
        t=V[F]; n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); nn=np.linalg.norm(n,axis=1)+1e-12; ny=np.abs(n[:,1])/nn
        k=(ny<0.3)&((t[:,:,1].max(1)-t[:,:,1].min(1))>=minh)
        if not k.any(): continue
        t=t[k]; cen=t[:,:,[0,2]].mean(1); dd,_=tree.query(cen); t=t[dd<rad]
        if len(t)==0: continue
        ymn=t[:,:,1].min(1);ymx=t[:,:,1].max(1)
        for a,b in ((0,1),(1,2),(2,0)):
            A=t[:,a];B=t[:,b]; l=np.hypot(B[:,0]-A[:,0],B[:,2]-A[:,2]); ns=np.maximum(2,np.ceil(l/step).astype(int)+1)
            idx=np.repeat(np.arange(len(t)),ns); u=(np.arange(ns.sum())-np.repeat(np.cumsum(ns)-ns,ns))/np.repeat(ns-1,ns)
            x=A[idx,0]+(B[idx,0]-A[idx,0])*u; z=A[idx,2]+(B[idx,2]-A[idx,2])*u
            pts.append(np.c_[x,z,ymn[idx],ymx[idx]])
    return np.concatenate(pts) if pts else np.zeros((0,4))
def pick(lo,hi,yprev,maxjump):
    dl=abs(lo-yprev) if lo>SENT+1 else 1e9; dh=abs(hi-yprev) if hi>SENT+1 else 1e9
    v,d=(lo,dl) if dl<=dh else (hi,dh)
    return (v if d<=maxjump else None)
def build(P0,road_mats,route,start_xz,start_dir_xz,sand_mats=(),log=print):
    R=Road(tris_of(P0,set(road_mats)))
    # --- resample/orient/reindex
    P,ds2=resample_closed(route[:,0],route[:,1],2.0)
    t=tangents(P); i0=int(np.argmin(np.hypot(P[:,0]-start_xz[0],P[:,1]-start_xz[1])))
    hx,hz=start_dir_xz
    if hx*math.sin(t[i0])+hz*math.cos(t[i0])<0: P=P[::-1].copy()
    i0=int(np.argmin(np.hypot(P[:,0]-start_xz[0],P[:,1]-start_xz[1]))); P=np.roll(P,-i0,axis=0)
    P=smooth_closed(P,2.5)
    # --- recentre on asphalt by edge midpoints (height gated), 3 iterations
    n=len(P); 
    lo,hi=R.layers(P[:,0],P[:,1]); yref=np.where(lo>SENT+1,lo,np.nan)
    for it in range(3):
        psi=tangents(P); eL=np.zeros(n);eR=np.zeros(n);yv=np.zeros(n);okk=np.zeros(n,bool); yr=float(np.nanmedian(yref)) if np.isnan(yref[0]) else float(yref[0])
        for i in range(n):
            runs,h,(nx,nz)=section(R,P[i],psi[i],yr)
            if not runs: runs,h,(nx,nz)=section(R,P[i],psi[i],yr,1e6)
            if not runs: continue
            main=min(runs,key=lambda r:0 if r[0]<=I0<=r[1] else min(abs(r[0]-I0),abs(r[1]-I0)))
            eL[i]=TS[main[1]]+0.125; eR[i]=-(TS[main[0]]-0.125); okk[i]=True
            v=h[(main[0]+main[1])//2]
            if v>SENT+1: yr=float(v); yv[i]=yr
            else: yv[i]=yr
        # robust edge outliers: replace where beyond 1.3*median+0.8 of window
        def robust(a):
            from scipy.ndimage import median_filter
            m=median_filter(np.where(okk,a,np.nan),size=31,mode='wrap') if False else None
            b=a.copy(); w=15
            for i in range(n):
                idx=np.arange(i-w,i+w+1)%n; v=a[idx][okk[idx]]
                if len(v)==0: continue
                md=np.median(v)
                if (not okk[i]) or abs(a[i]-md)>0.3*md+1.0: b[i]=md
            return b
        # operate in signed lateral: left edge= +eL, right edge= -eR
        Wl=robust(eL); Wr=robust(eR)
        c=0.5*(Wl-Wr); c=np.clip(c,-3,3)
        N=np.c_[np.cos(psi),-np.sin(psi)]; P=P+N*c[:,None]; P=smooth_closed(P,1.5)
        log('  recentre it',it,'mean|c| %.2f'%np.abs(c).mean())
    psi=tangents(P)
    # final edge pass
    eL=np.zeros(n);eR=np.zeros(n);yv=np.zeros(n);okk=np.zeros(n,bool);yr=yr
    for i in range(n):
        runs,h,(nx,nz)=section(R,P[i],psi[i],yr)
        if not runs: runs,h,(nx,nz)=section(R,P[i],psi[i],yr,1e6)
        if not runs: yv[i]=yr; continue
        main=min(runs,key=lambda r:0 if r[0]<=I0<=r[1] else min(abs(r[0]-I0),abs(r[1]-I0)))
        eL[i]=TS[main[1]]+0.125; eR[i]=-(TS[main[0]]-0.125); okk[i]=True
        v=h[(main[0]+main[1])//2]; 
        if v>SENT+1: yr=float(v)
        yv[i]=yr
    def robust2(a):
        b=a.copy(); w=15
        for i in range(n):
            idx=np.arange(i-w,i+w+1)%n; v=a[idx][okk[idx]]
            if len(v)==0: continue
            md=np.median(v)
            if (not okk[i]) or abs(a[i]-md)>0.3*md+1.0: b[i]=md
        return b
    aL=robust2(eL); aR=robust2(eR)
    half=np.median(0.5*(aL+aR)); cap=max(1.45*half,9.0)
    def slew(a,r=0.45):
        a=np.minimum(a,cap)
        for _ in range(2):
            for i in range(1,len(a)*2): a[i%len(a)]=min(a[i%len(a)],a[(i-1)%len(a)]+r)
            for i in range(len(a)*2-1,0,-1): a[(i-1)%len(a)]=min(a[(i-1)%len(a)],a[i%len(a)]+r)
        return a
    aL=slew(aL); aR=slew(aR); aL=smooth_closed(aL[:,None],1.5)[:,0]; aR=smooth_closed(aR[:,None],1.5)[:,0]
    yv=smooth_closed(yv[:,None],1.2)[:,0]
    # --- resample to ds=4 uniform, closed
    seg=np.hypot(*np.diff(np.vstack([P,P[:1]]),axis=0).T); s=np.r_[0,np.cumsum(seg)]; L=s[-1]; N=int(round(L/4.0)); ds=L/N; u=np.linspace(0,L,N,endpoint=False)
    def rs(a): 
        ap=np.r_[a,a[:1]]; return np.interp(u,s,ap)
    X=rs(P[:,0]);Z=rs(P[:,1]);Y=rs(yv);AL=rs(aL);AR=rs(aR)
    return dict(R=R,x=X,z=Z,y=Y,aL=AL,aR=AR,N=N,ds=ds,L=L)
