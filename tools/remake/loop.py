import numpy as np, math
from scipy import sparse
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree
def path_to(G,pred,a,b):
    seg=[b]
    while seg[-1]!=a:
        p=pred[seg[-1]]
        if p<0: return None
        seg.append(p)
    return seg[::-1]
def plen(g,p): return float(np.sum(np.hypot(np.diff(g.wx[p]),np.diff(g.wz[p]))))
def findloop(g,s,Lkm,ncand=160,block=11.0,verbose=True,score=None):
    n=g.n; dist,pred=dijkstra(g.G,directed=False,indices=s,return_predecessors=True)
    # geodesic-ish: length along cheapest path
    fin=np.flatnonzero(np.isfinite(dist)); 
    # approximate length per node via cost->length ratio ~ use euclid distance from s as proxy for candidate spread
    d2=np.hypot(g.wx[fin]-g.wx[s],g.wz[fin]-g.wz[s])
    # pick candidates spread at various euclid distances / angles
    rng=np.random.RandomState(1); cand=rng.choice(fin,size=min(ncand*4,len(fin)),replace=False)
    best=None; tree=cKDTree(np.c_[g.wx,g.wz]); L=Lkm*1000
    tried=0
    for h in cand:
        p1=path_to(g.G,pred,s,int(h))
        if p1 is None: continue
        l1=plen(g,p1)
        if not (0.25*L<l1<0.75*L): continue
        tried+=1
        if tried>ncand: break
        P=np.c_[g.wx[p1],g.wz[p1]]; hh=g.nh[p1]
        keep=np.ones(n,bool)
        idx=tree.query_ball_point(P[::2],block)
        for k,lst in zip(range(0,len(p1),2),idx):
            lst=np.array(lst,int)
            if len(lst)==0: continue
            m=np.abs(g.nh[lst]-hh[k])<2.0; keep[lst[m]]=False
        # keep endpoints neighbourhood open
        for e in (s,int(h)):
            near=tree.query_ball_point([g.wx[e],g.wz[e]],14.0); near=np.array(near,int); near=near[np.abs(g.nh[near]-g.nh[e])<2.0]; keep[near]=True
        D=sparse.diags(keep.astype(float)); G2=(D@g.G@D).tocsr()
        d2_,pr2=dijkstra(G2,directed=False,indices=int(h),return_predecessors=True)
        if not np.isfinite(d2_[s]): continue
        p2=path_to(G2,pr2,int(h),s)
        if p2 is None: continue
        loop=p1+p2[1:-1]; tot=plen(g,loop)+0
        err=abs(tot-L) if score is None else score(loop)
        if best is None or err<best[0]: best=(err,loop,tot)
        if verbose and tried%10==0: print('  tried',tried,'best len %.0f'%best[2])
    return best
