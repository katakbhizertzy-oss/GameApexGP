import sys,json,numpy as np,math,time,cv2,warnings
warnings.filterwarnings('ignore')
from build2 import *
from auto import analyse
from refine import resample_closed,smooth_closed,tangents
META=json.load(open('meta.json'))
def cleanup(P):
    for _ in range(60):
        v=np.roll(P,-1,axis=0)-P; vp=np.roll(v,1,axis=0)
        dot=(v*vp).sum(1)/(np.linalg.norm(v,axis=1)*np.linalg.norm(vp,axis=1)+1e-9)
        bad=np.flatnonzero(dot<0.2)
        if len(bad)==0: break
        drop=set()
        for i in bad:
            for k in range(-2,3): drop.add((i+k)%len(P))
        keep=np.array([i for i in range(len(P)) if i not in drop]); P=P[keep]
        P,_=resample_closed(P[:,0],P[:,1],2.0)
    return P
def despike(G,loop):
    loop=list(loop); changed=True; cnt=0
    while changed and cnt<50:
        changed=False; cnt+=1
        X=np.c_[G.wx[loop],G.wz[loop]]; H=G.nh[loop]; tr=cKDTree(X)
        for i,j in sorted(tr.query_pairs(2.2)):
            if 4<j-i<200 and abs(H[i]-H[j])<1.0:
                loop=loop[:i+1]+loop[j+1:]; changed=True; break
        # wrap seam
    return loop
def pick_mats(glb,extra=None,drop=None,wmax=26,smin=250):
    rows=analyse(glb); sel=[r[0] for r in rows if r[3]>=smin and 4.5<=r[4]<=wmax]
    if extra: sel=sorted(set(sel)|set(extra))
    if drop: sel=[m for m in sel if m not in drop]
    return sel,rows
def run(tag,wmax=26,smin=250,mats=None,start=None,dirv=None,km=None,seedxz=None,cw=None,extra=None,drop=None,wall=True):
    M=META[tag]; km=km or M['km']; glb=M['glb']
    if mats is None: mats,rows=pick_mats(glb,extra,drop,wmax,smin); print('mats',mats)
    js,b=read_glb(f'/home/claude/c/model sirkuit part2/{glb}.glb.gz'); P0=list(prims(js,b))
    R=Road(tris_of(P0,set(mats))); G=Graph(R); print('nodes',G.n)
    if seedxz is None: seedxz=start
    if seedxz is None:
        # widest road node as seed
        s=int(np.argmax(G.ndt))
    else: s=G.snap(seedxz[0],seedxz[1],None)
    def score(loop):
        lp=despike(G,loop); X=np.c_[G.wx[lp],G.wz[lp]]
        try:
            Q,_=resample_closed(X[:,0],X[:,1],2.0); Q=cleanup(Q); Q=smooth_closed(Q,3.0)
        except Exception: return 1e9
        seg=np.hypot(*np.diff(np.vstack([Q,Q[:1]]),axis=0).T); Lq=seg.sum()
        a=Q; b=np.roll(Q,-3,axis=0); c=np.roll(Q,-6,axis=0)
        ab=np.hypot(*(b-a).T);bc=np.hypot(*(c-b).T);ca=np.hypot(*(a-c).T); ar=np.abs((b[:,0]-a[:,0])*(c[:,1]-a[:,1])-(c[:,0]-a[:,0])*(b[:,1]-a[:,1]))/2
        R_=ab*bc*ca/(4*ar+1e-9); minR=np.percentile(R_,0.5)
        return abs(Lq-km*1000)+120*max(0,10-minR)
    best=None
    for blk in (11.0,7.0,4.5):
        bb=findloop(G,s,km,verbose=False,score=score,block=blk)
        if bb is not None and (best is None or bb[0]<best[0]): best=bb
    print('loop raw %.0f m, score %.0f (km %.3f)'%(best[2],best[0],km))
    loop=despike(G,best[1]); X=np.c_[G.wx[loop],G.wz[loop]]; P,ds=resample_closed(X[:,0],X[:,1],2.0); P=cleanup(P); P=smooth_closed(P,3.0)
    # orientation: clockwise (area>0) if cw
    A=0.5*np.sum(P[:,0]*np.roll(P[:,1],-1)-np.roll(P[:,0],-1)*P[:,1])
    if cw is not None and (A>0)!=cw: P=P[::-1].copy()
    if start is None:
        # start on longest straight (curvature) 
        hd=np.unwrap(tangents(P)); k=np.abs(np.gradient(smooth_closed(hd[:,None],8)[:,0],2.0)); st=k<1/900
        n=len(P); best_r=None; j=0
        while j<n:
            if st[j]:
                e=j
                while e+1<n and st[e+1]: e+=1
                if best_r is None or e-j>best_r[1]-best_r[0]: best_r=(j,e)
                j=e+1
            else: j+=1
        i0=best_r[0]+int(0.55*(best_r[1]-best_r[0])) if best_r else 0
        start=(float(P[i0,0]),float(P[i0,1])); t=tangents(P)[i0]; dirv=(math.sin(t),math.cos(t))
        print('auto start',start,'straight %.0f m'%((best_r[1]-best_r[0])*2.0 if best_r else 0))
    np.save(f'route_{tag}.npy',P)
    B=build(P0,mats,P,start,dirv)
    D=finish(P0,js,b,mats,B)
    A2=0.5*np.sum(np.array(D['x'])*np.roll(D['z'],-1)-np.roll(D['x'],-1)*np.array(D['z']))
    D.update(dict(id=M['id'],name=M['name'],glb_file=M['glb']+'.glb',country=M['country'],tag_text=M['tag'],km=round(D['len']/1000,3)))
    D['dir_text']='searah jarum jam' if A2>0 else 'berlawanan arah jarum jam'
    D['road']=mats; D['start']=start
    json.dump(D,open(f'new_{tag}.json','w')); json.dump(dict(glb=M['glb'],tag=tag,road=mats,start=start,dir=dirv),open(f'cfg_{tag}.json','w'))
    wL=np.array(D['wL']);aL=np.array(D['aL']);wR=np.array(D['wR']);aR=np.array(D['aR'])
    print(tag,'N',D['N'],'len',D['len'],'W med %.1f'%np.median(aL+aR),'wall margin min %.1f/%.1f'%((wL-aL).min(),(wR-aR).min()),'gravel%% %.0f'%(100*np.mean((np.array(D['g1L'])>0)|(np.array(D['g1R'])>0))),'drs',D['drs'],D['dir_text'])
    return D
if __name__=='__main__':
    tag=sys.argv[1]; run(tag)
