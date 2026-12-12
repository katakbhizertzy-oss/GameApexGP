import numpy as np, math, cv2
from scipy import sparse
from scipy.sparse.csgraph import dijkstra
from trace import *
class Graph:
    def __init__(s,R,sub=2):
        s.R=R; s.sub=sub; lo=R.lo[::sub,::sub]; hi=R.hi[::sub,::sub]
        s.H,s.W=lo.shape; v0=lo>SENT+1; v1=v0&((hi-lo)>1.0)
        m=(R.lo>SENT+1).astype(np.uint8); dt=cv2.distanceTransform(m,cv2.DIST_L2,5)*CELL; s.dt=dt[::sub,::sub]
        s.v=[v0,v1]; s.h=[lo,hi]
        s.id=[np.full((s.H,s.W),-1,np.int64) for _ in range(2)]; n=0
        for k in (0,1):
            idx=np.flatnonzero(s.v[k]); s.id[k].flat[idx]=np.arange(n,n+len(idx)); n+=len(idx)
        s.n=n; rows=[];cols=[];w=[]
        for dr,dc in [(0,1),(1,0),(1,1),(1,-1)]:
            L=math.hypot(dr,dc)*sub*CELL
            r0=slice(max(0,-dr),s.H-max(0,dr)); r1=slice(max(0,dr),s.H-max(0,-dr)) 
            c0=slice(max(0,-dc),s.W-max(0,dc)); c1=slice(max(0,dc),s.W-max(0,-dc))
            for ka in (0,1):
                for kb in (0,1):
                    va=s.v[ka][r0,c0]; vb=s.v[kb][r1,c1]
                    ok=va&vb&(np.abs(s.h[ka][r0,c0]-s.h[kb][r1,c1])<0.8)
                    ia=s.id[ka][r0,c0][ok]; ib=s.id[kb][r1,c1][ok]
                    d=0.5*(s.dt[r0,c0][ok]+s.dt[r1,c1][ok]); cost=L*(1+25.0/(d+0.5)**2)
                    rows.append(ia);cols.append(ib);w.append(cost)
        r=np.concatenate(rows);c=np.concatenate(cols);ww=np.concatenate(w)
        s.G=sparse.csr_matrix((np.r_[ww,ww],(np.r_[r,c],np.r_[c,r])),shape=(n,n))
        # node tables
        s.nr=np.zeros(n,np.int32);s.nc=np.zeros(n,np.int32);s.nh=np.zeros(n,np.float32);s.nl=np.zeros(n,np.int8);s.ndt=np.zeros(n,np.float32)
        for k in (0,1):
            rr,cc=np.nonzero(s.v[k]); ii=s.id[k][rr,cc]; s.nr[ii]=rr;s.nc[ii]=cc;s.nh[ii]=s.h[k][rr,cc];s.nl[ii]=k;s.ndt[ii]=s.dt[rr,cc]
        s.wx=(s.nc*sub*CELL+R.ox).astype(np.float64); s.wz=(s.nr*sub*CELL+R.oz).astype(np.float64)
        s.bridge()
    def bridge(s,rad=10.0,minsz=250):
        from scipy.sparse.csgraph import connected_components
        from scipy.spatial import cKDTree
        nc,lab=connected_components(s.G,directed=False); sz=np.bincount(lab); keep=np.flatnonzero(sz[lab]>=minsz)
        tr=cKDTree(np.c_[s.wx[keep],s.wz[keep]]); pr=tr.query_pairs(rad,output_type='ndarray')
        if len(pr)==0: return
        a=keep[pr[:,0]];b=keep[pr[:,1]]; ok=(lab[a]!=lab[b])&(np.abs(s.nh[a]-s.nh[b])<3.0); a=a[ok];b=b[ok]
        if len(a)==0: return
        d=np.hypot(s.wx[a]-s.wx[b],s.wz[a]-s.wz[b]); key=np.minimum(lab[a],lab[b])*100000+np.maximum(lab[a],lab[b])
        sel=[]
        for k in np.unique(key):
            idx=np.flatnonzero(key==k); idx=idx[np.argsort(d[idx])][:3]; sel+=list(idx)
        sel=np.array(sel); w=6.0*d[sel]+2.0
        s.G=(s.G+sparse.csr_matrix((np.r_[w,w],(np.r_[a[sel],b[sel]],np.r_[b[sel],a[sel]])),shape=(s.n,s.n))).tocsr()
        print('  bridged',len(sel),'links')
    def snap(s,x,z,y=None,rad=10.0,mindt=3.0):
        """nearest node with clearance (prefers high dt) within rad"""
        m=(np.abs(s.wx-x)<rad)&(np.abs(s.wz-z)<rad)
        cand=np.flatnonzero(m)
        if len(cand)==0: return None
        d=np.hypot(s.wx[cand]-x,s.wz[cand]-z); sc=d-1.5*np.minimum(s.ndt[cand],8)
        if y is not None: sc=sc+3*np.abs(s.nh[cand]-y)
        ok=s.ndt[cand]>=mindt
        if ok.any(): sc=np.where(ok,sc,1e9)
        return int(cand[np.argmin(sc)])
    def route(s,hints):
        """hints: list of node ids (closed loop). returns node list"""
        path=[]
        for a,b in zip(hints,hints[1:]+hints[:1]):
            dist,pred=dijkstra(s.G,directed=False,indices=a,return_predecessors=True)
            if not np.isfinite(dist[b]): raise RuntimeError('no path between hints %d %d'%(a,b))
            seg=[b]; 
            while seg[-1]!=a: seg.append(pred[seg[-1]])
            path+=seg[::-1][:-1]
        return path
