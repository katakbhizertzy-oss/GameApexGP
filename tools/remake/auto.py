import sys,io,numpy as np,cv2,warnings,collections
warnings.filterwarnings('ignore')
from glbload import *
from PIL import Image
from skimage.morphology import skeletonize
def analyse(glb):
    js,b=read_glb(f'/home/claude/c/model sirkuit part2/{glb}.glb.gz'); mats=js['materials']; imgs=js.get('images',[]); tex=js.get('textures',[])
    by=collections.defaultdict(list)
    for m,V,F,mi in prims(js,b): by[m].append((V,F))
    rows=[]
    for m,L in by.items():
        if m is None: continue
        ar=0;fl=0;T=[]
        for V,F in L:
            t=V[F]; n=np.cross(t[:,1]-t[:,0],t[:,2]-t[:,0]); nn=np.linalg.norm(n,axis=1); ny=np.abs(n[:,1])/(nn+1e-12); a=nn/2; ar+=a.sum(); fl+=a[ny>0.9].sum(); T.append(t[ny>0.9])
        if fl<4000 or fl<0.8*ar: continue
        pm=mats[m].get('pbrMetallicRoughness',{}); bc=pm.get('baseColorTexture')
        try:
            if bc is None: col=np.array([int(255*c) for c in pm.get('baseColorFactor',[1,1,1,1])[:3]],float)
            else:
                im=imgs[tex[bc['index']]['source']]; bv=js['bufferViews'][im['bufferView']]
                d=bytes(b[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']]); I=Image.open(io.BytesIO(d)).convert('RGB').resize((16,16)); col=np.asarray(I).reshape(-1,3).mean(0)
        except Exception: continue
        if col.max()-col.min()>30 or col.max()>160: continue
        T=np.concatenate(T); xz=T[:,:,[0,2]]; lo=xz.reshape(-1,2).min(0)-4; hi=xz.reshape(-1,2).max(0)+4; cell=2.0
        W=int((hi[0]-lo[0])/cell)+1; H=int((hi[1]-lo[1])/cell)+1
        if W*H>40e6: continue
        mk=np.zeros((H,W),np.uint8)
        for tri in ((xz-lo)/cell).astype(np.int32): cv2.fillConvexPoly(mk,tri,1)
        mk=cv2.morphologyEx(mk,cv2.MORPH_CLOSE,np.ones((3,3),np.uint8))
        sk=skeletonize(mk>0).sum()*cell; mw=(mk.sum()*cell*cell)/max(sk,1)
        rows.append((m,mats[m]['name'],int(fl),int(sk),round(mw,1),tuple(int(v) for v in col)))
    return rows
if __name__=='__main__':
    for r in analyse(sys.argv[1]): print(r)
