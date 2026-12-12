import sys,os
from track import *
tag=sys.argv[1]; cw={'bugatti':True,'sarthe':True,'kleine':True,'lmkart':True,'nbr22':True,'sachsenring':True,'yas':False,'zandvoort':True}[tag]
run(tag,wmax=float(os.environ.get('WMAX',30)),smin=float(os.environ.get('SMIN',200)),cw=cw)
