import gzip,json,struct,numpy as np
CT={5120:np.int8,5121:np.uint8,5122:np.int16,5123:np.uint16,5125:np.uint32,5126:np.float32}
NC={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4,'MAT4':16}
def read_glb(path):
    raw=gzip.open(path,'rb').read() if path.endswith('.gz') else open(path,'rb').read()
    n=struct.unpack('<I',raw[12:16])[0]; js=json.loads(raw[20:20+n]); off=20+n
    bl=struct.unpack('<I',raw[off:off+4])[0]; binb=memoryview(raw)[off+8:off+8+bl]
    return js,binb
def acc(js,binb,i):
    a=js['accessors'][i]; bv=js['bufferViews'][a['bufferView']]
    dt=np.dtype(CT[a['componentType']]); nc=NC[a['type']]
    start=bv.get('byteOffset',0)+a.get('byteOffset',0); stride=bv.get('byteStride')
    if stride and stride!=dt.itemsize*nc:
        arr=np.ndarray((a['count'],nc),dtype=dt,buffer=binb,offset=start,strides=(stride,dt.itemsize)).copy()
    else:
        arr=np.frombuffer(binb,dtype=dt,count=a['count']*nc,offset=start).reshape(a['count'],nc).copy()
    if a.get('normalized'):
        d=dt.type
        if d==np.int16: arr=np.maximum(arr/32767.0,-1.0)
        elif d==np.uint16: arr=arr/65535.0
        elif d==np.int8: arr=np.maximum(arr/127.0,-1.0)
        elif d==np.uint8: arr=arr/255.0
    return arr
def node_mats(js):
    nodes=js['nodes']; M={}
    def mat(n):
        if 'matrix' in n: return np.array(n['matrix'],dtype=np.float64).reshape(4,4).T
        T=np.eye(4); 
        if 'scale' in n: T=np.diag(list(n['scale'])+[1])@T
        if 'rotation' in n:
            x,y,z,w=n['rotation']; R=np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]]); Rm=np.eye(4);Rm[:3,:3]=R;T=Rm@T
        if 'translation' in n: Tm=np.eye(4);Tm[:3,3]=n['translation'];T=Tm@T
        return T
    res=[]
    def walk(i,P):
        W=P@mat(nodes[i])
        if 'mesh' in nodes[i]: res.append((nodes[i]['mesh'],W))
        for c in nodes[i].get('children',[]): walk(c,W)
    for r in js['scenes'][js.get('scene',0)]['nodes']: walk(r,np.eye(4))
    return res
def prims(js,binb):
    """yield (material, V(world float32 Nx3), F(int32 Mx3), nodeindex info)"""
    for mi,W in node_mats(js):
        for pr in js['meshes'][mi]['primitives']:
            if pr.get('mode',4)!=4: continue
            P=acc(js,binb,pr['attributes']['POSITION']).astype(np.float64)
            Pw=(P@W[:3,:3].T+W[:3,3]).astype(np.float32)
            if 'indices' in pr: I=acc(js,binb,pr['indices']).reshape(-1).astype(np.int32)
            else: I=np.arange(len(P),dtype=np.int32)
            yield pr.get('material'),Pw,I.reshape(-1,3),mi
