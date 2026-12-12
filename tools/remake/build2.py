import numpy as np, math, io
from scipy.spatial import cKDTree
from build import *
from PIL import Image
def sand_materials(js,b,P):
    mats=js['materials']; imgs=js.get('images',[]); tex=js.get('textures',[]); out=[]
    areas={}
    for m,V,F,mi in P:
        if m is None: continue
        t=V[F]; n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); nn=np.linalg.norm(n,axis=1); ny=np.abs(n[:,1])/(nn+1e-12)
        areas[m]=areas.get(m,0)+float((nn/2)[ny>0.9].sum())
    for m,a in areas.items():
        if a<800: continue
        pm=mats[m].get('pbrMetallicRoughness',{}); bc=pm.get('baseColorTexture')
        try:
            if bc is None: col=np.array([int(255*c) for c in pm.get('baseColorFactor',[1,1,1,1])[:3]])
            else:
                im=imgs[tex[bc['index']]['source']]; bv=js['bufferViews'][im['bufferView']]
                d=bytes(b[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']]); I=Image.open(io.BytesIO(d)).convert('RGB').resize((16,16)); col=np.asarray(I).reshape(-1,3).mean(0)
        except Exception: continue
        r,g,bl=col
        if r>g>bl and (r-bl)>35 and r>150 and g/r>0.82 and (r-bl)<110: out.append(m)
    return out
def finish(P0,js,b,road_mats,B,log=print):
    N=B['N'];ds=B['ds'];x=B['x'];z=B['z'];y=B['y'];aL=B['aL'];aR=B['aR'];R=B['R']
    pts=np.c_[x,z]; tree=cKDTree(pts)
    psi=tangents(pts); nx=np.cos(psi); nz=-np.sin(psi)
    # ---- ground raster
    lo_=pts.min(0)-80; hi_=pts.max(0)+80
    Tg=flatTris(P0,set(),0.5,near=(lo_,hi_))
    Tg=subdivide(Tg,10.0); cen=Tg[:,:,[0,2]].mean(1); dd,_=tree.query(cen); Tg=Tg[dd<85]
    log('  ground tris',len(Tg)); Gd=Road(Tg,margin=10)
    # ---- hL/hR profiles
    NH=21; hL=np.zeros((N,NH));hR=np.zeros((N,NH)); absL=np.zeros((N,NH));absR=np.zeros((N,NH))
    for side,(sg,H,A) in enumerate(((1,hL,absL),(-1,hR,absR))):
        prev=y.copy(); A[:,0]=y
        for k in range(1,NH):
            d=2.0*k; lo,hi=Gd.layers(x+sg*nx*d,z+sg*nz*d)
            dl=np.where(lo>SENT+1,np.abs(lo-prev),1e9); dh=np.where(hi>SENT+1,np.abs(hi-prev),1e9)
            v=np.where(dl<=dh,lo,hi); dm=np.minimum(dl,dh); ok=dm<=2.2
            prev=np.where(ok,v,prev); A[:,k]=prev
        H[:]=(A-y[:,None])*100
    # smooth along track lightly
    hL=smooth_closed(hL,1.0);hR=smooth_closed(hR,1.0); hL[:,0]=0;hR[:,0]=0
    absL=y[:,None]+hL/100; absR=y[:,None]+hR/100
    # ---- walls
    Wp=wall_points(P0,None,tree,85.0); log('  wall pts',len(Wp)); wt=cKDTree(Wp[:,:2])
    sandm=sand_materials(js,b,P0); SR=Road(tris_of(P0,set(sandm),0.5),margin=10) if sandm else None
    log('  sand mats',sandm)
    ds_=np.arange(0.5,70.01,0.4); nd=len(ds_); wall=[None,None]; g0=[np.zeros(N),np.zeros(N)];g1=[np.zeros(N),np.zeros(N)]
    for side,(sg,A,a) in enumerate(((1,absL,aL),(-1,absR,aR))):
        X=x[:,None]+sg*nx[:,None]*ds_[None,:]; Zz=z[:,None]+sg*nz[:,None]*ds_[None,:]
        # ground height along scan: interp absolute profile (clamped beyond 40m)
        kk=np.minimum(ds_/2.0,19.999); k0=kk.astype(int); fr=kk-k0
        yg=A[:,k0]*(1-fr)+A[:,k0+1]*fr
        d_,ix=wt.query(np.c_[X.ravel(),Zz.ravel()],k=3,distance_upper_bound=0.45)
        M=len(Wp); ixc=np.minimum(ix,M-1); valid=ix<M
        ygr=yg.ravel()[:,None]; ymn=Wp[ixc,2]; ymx=Wp[ixc,3]
        gate=valid&(ymn<ygr+1.2)&(ymx>ygr+0.5); hit=gate.any(1).reshape(N,nd)
        start=(ds_[None,:]>=(a[:,None]+0.8)); hit&=start
        hd=np.where(hit.any(1),ds_[np.argmax(hit,1)],1e9)
        # other road beyond a gap
        lo,hi=R.layers(X.ravel(),Zz.ravel()); lo=lo.reshape(N,nd);hi=hi.reshape(N,nd)
        dl=np.abs(lo-y[:,None]);dh=np.abs(hi-y[:,None]); isr=((lo>SENT+1)&(dl<1.8))|((hi>SENT+1)&(dh<1.8))
        beyond=ds_[None,:]>(a[:,None]+1.2); cand=isr&beyond
        # require a non-road gap of >=0.8m before
        gapok=np.zeros_like(cand)
        for j in range(3,nd): gapok[:,j]=cand[:,j]&(~isr[:,j-3:j]).all(1)
        od=np.where(gapok.any(1),ds_[np.argmax(gapok,1)]-0.4,1e9)
        w=np.minimum(np.minimum(hd,od),a+45.0); w=np.maximum(w,a+1.0)
        # robust: min filter +-2 then smooth
        wm=np.min([np.roll(w,s) for s in range(-2,3)],axis=0); w=smooth_closed(wm[:,None],1.2)[:,0]; w=np.maximum(w,a+1.0)
        wall[side]=w
        if SR is not None:
            sl,sh=SR.layers(X.ravel(),Zz.ravel()); sl=sl.reshape(N,nd); sand=(sl>SENT+1)&(np.abs(sl-yg)<3)&(ds_[None,:]>=(a[:,None]+0.8))&(ds_[None,:]<w[:,None])
            has=sand.any(1); f=np.argmax(sand,1); l=nd-1-np.argmax(sand[:,::-1],1)
            g0[side]=np.where(has,ds_[f],0); g1[side]=np.where(has,ds_[l]+0.4,0)
    wL,wR=wall
    # ---- drs: straights by curvature
    hd=np.unwrap(tangents(pts)); k=np.abs(np.gradient(smooth_closed(hd[:,None],5)[:,0],ds)); st=k<1/800
    # cyclic runs
    runs=[];i=0; stt=np.concatenate([st,st]); j=0
    while j<N:
        if st[j]:
            e=j
            while stt[e+1] and e-j<N: e+=1
            runs.append((j,e)); j=e+1
        else: j+=1
    if st[0] and st[-1] and len(runs)>1: runs[0]=(runs[-1][0],runs[0][1]+N); runs=runs[:-1]
    runs=[r for r in runs if (r[1]-r[0])*ds>=450]; runs.sort(key=lambda r:-(r[1]-r[0])); runs=runs[:2]
    drs=[]
    for a_,b_ in runs:
        A=(a_*ds+40)%(N*ds); Bv=(b_*ds-110)%(N*ds)
        if (b_-a_)*ds-150<200: continue
        if A<Bv: drs.append([int(A),int(Bv)])
        else: drs+= [[int(A),0],[0,int(Bv)]]
    if not drs: drs=[[int(N*ds*0.8),0]]
    return dict(N=N,ds=round(ds,5),x=np.round(x,2).tolist(),z=np.round(z,2).tolist(),y=np.round(y-y[0],2).tolist(),
        aL=np.round(aL,1).tolist(),aR=np.round(aR,1).tolist(),wL=np.round(wL,1).tolist(),wR=np.round(wR,1).tolist(),
        g0L=np.round(g0[0]).astype(int).tolist(),g1L=np.round(g1[0]).astype(int).tolist(),g0R=np.round(g0[1]).astype(int).tolist(),g1R=np.round(g1[1]).astype(int).tolist(),
        hL=np.round(hL).astype(int).ravel().tolist(),hR=np.round(hR).astype(int).ravel().tolist(),y0=float(y[0]),len=int(round(N*ds)),drs=drs)
