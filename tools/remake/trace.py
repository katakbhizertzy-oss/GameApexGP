import numpy as np, cv2, json, math, sys
from glbload import *
CELL=0.5; SENT=-9999.0
def tris_of(P,mats,nymin=0.7):
    out=[]
    for m,V,F,mi in P:
        if m in mats:
            t=V[F]; n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); ny=np.abs(n[:,1])/(np.linalg.norm(n,axis=1)+1e-12)
            out.append(t[ny>nymin])
    return np.concatenate(out)
class Road:
    def __init__(s,T,margin=60):
        pts=T.reshape(-1,3); lo=pts[:,[0,2]].min(0)-margin; hi=pts[:,[0,2]].max(0)+margin
        s.ox,s.oz=float(lo[0]),float(lo[1]); s.W=int((hi[0]-lo[0])/CELL)+1; s.H=int((hi[1]-lo[1])/CELL)+1
        ym=T[:,:,1].mean(1); order=np.argsort(-ym)
        s.lo=np.full((s.H,s.W),SENT,np.float32); s.hi=np.full((s.H,s.W),SENT,np.float32)
        SH=3; k=1<<SH
        def draw(img,ids):
            xy=np.round(((T[ids][:,:,[0,2]]-[s.ox,s.oz])/CELL)*k).astype(np.int32)
            for tri,h in zip(xy,ym[ids]): cv2.fillConvexPoly(img,tri,float(h),lineType=cv2.LINE_8,shift=SH)
        draw(s.lo,order); draw(s.hi,order[::-1])
    def px(s,x,z): return ((np.asarray(z)-s.oz)/CELL).astype(np.int64),((np.asarray(x)-s.ox)/CELL).astype(np.int64)
    def layers(s,x,z):
        r,c=s.px(x,z); ok=(r>=0)&(r<s.H)&(c>=0)&(c<s.W); r=np.clip(r,0,s.H-1); c=np.clip(c,0,s.W-1)
        return np.where(ok,s.lo[r,c],SENT),np.where(ok,s.hi[r,c],SENT)
    def at(s,x,z,yref,gate=1.6):
        lo,hi=s.layers(x,z); dl=np.abs(lo-yref); dh=np.abs(hi-yref)
        use_h=(dh<dl); h=np.where(use_h,hi,lo); d=np.where(use_h,dh,dl)
        return (lo>SENT+1)&(d<=gate),h
def runs_of(b):
    d=np.diff(np.concatenate([[0],b.astype(np.int8),[0]])); st=np.where(d==1)[0]; en=np.where(d==-1)[0]-1; return list(zip(st,en))
def trace(R,start_xz,psi0,yref0,Lexp,step=1.0,log=None):
    TS=np.arange(-45,45.001,0.25); n0=len(TS)
    p=np.array(start_xz,float); psi=psi0; yref=yref0
    C=[];E=[];Y=[];Wp=None; eL=eR=None; flags=0
    start=p.copy(); s=0.0; hist=[]
    for it in range(int(Lexp*1.6/step)+10):
        nx,nz=math.cos(psi),-math.sin(psi)
        xs=p[0]+nx*TS; zs=p[1]+nz*TS
        ok,h=R.at(xs,zs,yref)
        # close small gaps (<=1 m)
        for a,b in runs_of(~ok):
            if a>0 and b<n0-1 and (b-a+1)<=4: ok[a:b+1]=True
        rr=runs_of(ok)
        if not rr: flags+=1; 
        if rr:
            i0=n0//2; main=min(rr,key=lambda r:0 if r[0]<=i0<=r[1] else min(abs(r[0]-i0),abs(r[1]-i0)))
            a=TS[main[0]]-0.125; b=TS[main[1]]+0.125   # a=right edge(t<0), b=left edge
            if Wp is None: Lt,Rt=b,a
            else:
                if abs((b-a)-Wp)<0.22*Wp: Lt,Rt=b,a
                else:
                    ends=[TS[r[1]]+0.125 for r in rr]; sts=[TS[r[0]]-0.125 for r in rr]
                    cl=min(ends,key=lambda v:abs(v-eL)); cr=min(sts,key=lambda v:abs(v+eR))
                    Lt=cl if abs(cl-eL)<2.0 else eL
                    Rt=cr if abs(cr+eR)<2.0 else -eR
                    flags+=1
            c=0.5*(Lt+Rt); c=max(-1.0,min(1.0,c)); 
            Wn=Lt-Rt
            Wp=Wn if Wp is None else 0.9*Wp+0.1*Wn
            eL=Lt-c; eR=c-Rt
            p=p+np.array([nx,nz])*c
            # height at center
            ok2,h2=R.at(np.array([p[0]]),np.array([p[1]]),yref)
            if ok2[0]: yref=float(h2[0])
        C.append(p.copy()); E.append((eL,eR)); Y.append(yref)
        s+=step
        # heading
        k=4
        if len(C)>k:
            d=C[-1]-C[-1-k]; psb=math.atan2(d[0],d[1]); 
            if len(C)>2*k: d2=C[-1-k]-C[-1-2*k]; ps2=math.atan2(d2[0],d2[1]); kap=((psb-ps2+math.pi)%(2*math.pi)-math.pi)/k
            else: kap=0
            psi=psb+kap*(k/2+1)
        p=p+np.array([math.sin(psi),math.cos(psi)])*step
        if s>0.8*Lexp and np.hypot(*(p-start))<6.0 and (len(C)>50):
            break
    return np.array(C),np.array(E),np.array(Y),flags
