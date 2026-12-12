import sys,json,numpy as np,warnings
warnings.filterwarnings('ignore')
from build2 import *
for tag in sys.argv[1:]:
    cfg=json.load(open(f'cfg_{tag}.json')); D=json.load(open(f'new_{tag}.json'))
    js,b=read_glb(f'/home/claude/c/model sirkuit part2/{cfg["glb"]}.glb.gz'); P0=list(prims(js,b))
    R=Road(tris_of(P0,set(cfg['road'])),margin=100)
    x=np.array(D['x']);z=np.array(D['z']);y=np.array(D['y'])+D['y0'];n=len(x);psi=tangents(np.c_[x,z]);nx=np.cos(psi);nz=-np.sin(psi)
    aL=np.array(D['aL']);aR=np.array(D['aR'])
    def on(px,pz): 
        ok,h=R.at(px,pz,y,3.0); return ok
    c=on(x,z); l=on(x+nx*(aL-0.6),z+nz*(aL-0.6)); r=on(x-nx*(aR-0.6),z-nz*(aR-0.6)); lo=on(x+nx*(aL+0.8),z+nz*(aL+0.8)); ro=on(x-nx*(aR+0.8),z-nz*(aR+0.8))
    dy=np.abs(np.diff(np.r_[y,y[0]]))/D['ds']
    seg=np.hypot(np.diff(np.r_[x,x[0]]),np.diff(np.r_[z,z[0]]))
    print(tag.ljust(11),'len',D['len'],'center on road %.1f%%'%(100*c.mean()),'| edge-in L %.0f%% R %.0f%% | just-outside is NOT road L %.0f%% R %.0f%%'%(100*l.mean(),100*r.mean(),100*(~lo).mean(),100*(~ro).mean()),'| max slope %.2f'%dy.max(),'| step %.2f-%.2f'%(seg.min(),seg.max()),'W %.1f-%.1f'%((aL+aR).min(),(aL+aR).max()))
