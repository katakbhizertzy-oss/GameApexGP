import sys,json,numpy as np,cv2,math
from build2 import *
tag=sys.argv[1]; cfg=json.load(open(f'cfg_{tag}.json')); D=json.load(open(f'new_{tag}.json'))
js,b=read_glb(f'/home/claude/c/model sirkuit part2/{cfg["glb"]}.glb.gz'); P0=list(prims(js,b))
R=Road(tris_of(P0,set(cfg['road'])),margin=100)
x=np.array(D['x']);z=np.array(D['z']);psi=tangents(np.c_[x,z]);nx=np.cos(psi);nz=-np.sin(psi)
img=cv2.cvtColor(((R.lo>SENT+1)*70).astype(np.uint8),cv2.COLOR_GRAY2BGR)
Wp=wall_points(P0,None,cKDTree(np.c_[x,z]),70.0,minh=0.45,step=0.6)
r,c=R.px(Wp[:,0],Wp[:,1]); ok=(r>=0)&(r<R.H)&(c>=0)&(c<R.W); img[r[ok],c[ok]]=(90,60,30)
def draw(off,col):
    for i in range(len(x)):
        for d,cc in off:
            r,c=R.px(x[i]+nx[i]*d[i],z[i]+nz[i]*d[i]); cv2.circle(img,(int(c),int(r)),1,cc,-1)
aL=np.array(D['aL']);aR=np.array(D['aR']);wL=np.array(D['wL']);wR=np.array(D['wR'])
draw([(aL,(0,255,0)),(-aR,(0,255,0)),(wL,(0,255,255)),(-wR,(0,255,255)),(0*aL,(0,0,255))],None)
r0,c0=R.px(x[0],z[0]); cv2.circle(img,(int(c0),int(r0)),12,(255,0,255),3)
cv2.imwrite(f'ovf_{tag}.png',cv2.resize(img,(1000,int(img.shape[0]*1000/img.shape[1])),interpolation=cv2.INTER_AREA))
# crops around given indices
for k,fi in enumerate([int(v) for v in sys.argv[2:]]):
    r,c=R.px(x[fi],z[fi]); h=300
    cr=img[max(0,r-h):r+h,max(0,c-h):c+h]; cv2.imwrite(f'ovz_{tag}_{k}.png',cv2.resize(cr,None,fx=1.6,fy=1.6,interpolation=cv2.INTER_NEAREST))
