import sys,json
from track import *
tag=sys.argv[1]; o=json.load(open(f'old/real_{tag}.json')); 
import math
st=(o['x'][0],o['z'][0]); d=(o['x'][1]-o['x'][0],o['z'][1]-o['z'][0]); l=math.hypot(*d); d=(d[0]/l,d[1]/l)
import os
run(tag,wmax=float(os.environ.get('WMAX',26)),smin=float(os.environ.get('SMIN',250)),start=st,dirv=d,cw=(o['dir']=='searah jarum jam'))
