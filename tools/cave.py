"""Carves Grandmother Cinder's library out of a mountain: python3 tools/cave.py  ->  public/models/cave.bin
Layout (metres): u32 nverts, u32 ntris, f32 lo[3], f32 ext | int16 xyz + u8 openness + pad per vertex | u16 indices."""
import numpy as np, struct
from scipy.ndimage import gaussian_filter
from skimage.measure import marching_cubes
import fast_simplification as fs
H=.55; X=np.arange(-54,56,H); Y=np.arange(-5,38,H); Z=np.arange(-84,74,H); x,y,z=np.meshgrid(X,Y,Z,indexing='ij'); x=x.astype('f4'); y=y.astype('f4'); z=z.astype('f4')
rs=np.random.RandomState(4)
def noise(s,seed):
    r=np.random.RandomState(seed).randn(*x.shape).astype('f4'); n=gaussian_filter(r,s/H/2.4,mode='wrap'); return n/n.std()
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/k,0,1); return b*(1-h)+a*h-k*h*(1-h)
def cap(a,b,r0,r1,sy=1.):
    a=np.array(a,float); b=np.array(b,float); d=b-a; t=np.clip(((x-a[0])*d[0]+(y-a[1])*d[1]+(z-a[2])*d[2])/(d@d),0,1); return np.sqrt((x-a[0]-d[0]*t)**2+((y-a[1]-d[1]*t)/sy)**2+(z-a[2]-d[2]*t)**2)-(r0+(r1-r0)*t)
def ell(c,r): k=np.sqrt(((x-c[0])/r[0])**2+((y-c[1])/r[1])**2+((z-c[2])/r[2])**2); return (k-1)*min(r)
cav=ell((0,2,-2),(33,23,31)); cav=smin(cav,cap((0,2.5,24),(3,3,44),6.2,5.6),4); cav=smin(cav,cap((3,3,44),(0,3,80),5.6,6.4),3); cav=smin(cav,cap((0,4,-24),(0,7,-90),12.5,17.,1.05),6)
cav=smin(cav,cap((24,2.5,9),(35,2.5,9),4.6,4.2),2); cav=smin(cav,ell((41,3,10),(9,7.5,9)),2.5); cav=smin(cav,ell((-33,4,8),(9,9,9)),4); cav=smin(cav,cap((-7,16,-6),(-9,46,-6),6.6,5.0),3)
cav+=noise(9,1)*.95+noise(3.2,2)*.36+noise(1.4,3)*.13+np.sin(y*1.9+noise(12,5)*1.4)*.16
# pillars that never quite gave up
for px,pz,r in [(-20,-20,2.3),(21,-17,2.6),(-17,20,1.9),(18,21,2.1),(25.5,-3,1.7)]:
    d=np.sqrt((x-px-np.sin(y*.21+px)*.7)**2+(z-pz-np.cos(y*.18)*.6)**2); cav=-smin(-cav,d-(r+.085*np.clip(np.abs(y-8.5)-2,0,99)**1.45),2.4)
# stalactites: grow down from wherever the roof is
top=np.where(cav<0,y,-99).max(axis=1)
for _ in range(150):
    a=rs.rand()*6.283; q=np.sqrt(rs.rand())*30; px,pz=np.cos(a)*q,np.sin(a)*q-2
    if np.hypot(px+7,pz+6)<8.5: continue
    if rs.rand()<.22: px,pz=(rs.rand()-.5)*11,30+rs.rand()*40
    i,j=int((px-X[0])/H),int((pz-Z[0])/H); yt=top[i,j]
    if yt<4: continue
    L=(1.2+rs.rand()**2*5.2)*(1 if yt>9 else .42); w=.28+L*.135; t=np.clip((yt+1.2-y)/(L+1.2),0,1.6); d=np.sqrt((x-px)**2+(z-pz)**2)-w*(1-t)*(1+.12*np.sin(y*5)); d=np.where(t>1,np.maximum(d,(t-1)*(L+1.2)),d); cav=-smin(-cav,d,.8)
# the outside of the mountain, where the cave lets out onto the sky
out=-(z+58+noise(13,8)*2.6+noise(4,9)*.7+np.abs(x)*.16-np.clip(y-18,0,99)*.35); solid=np.maximum(-cav,out)
v,f,n,_=marching_cubes(solid,0,spacing=(H,H,H)); v+=[X[0],Y[0],Z[0]]; c=v[f].mean(1); keep=(c[:,1]>-2.2)&(c[:,0]>X[0]+1)&(c[:,0]<X[-1]-1)&(c[:,2]>Z[0]+1)&(c[:,2]<Z[-1]-1)&(c[:,1]<Y[-1]-1); f=f[keep]
u,inv=np.unique(f,return_inverse=True); v=v[u]; f=inv.reshape(-1,3); print('raw',len(v),len(f)); v,f=fs.simplify(v.astype('f4'),f.astype('i4'),target_count=56000)
air=gaussian_filter((solid>0).astype('f4'),3.2/H/2); ix=[np.clip(np.round((v[:,k]-[X[0],Y[0],Z[0]][k])/H).astype(int),0,x.shape[k]-1) for k in range(3)]; op=np.clip((air[ix[0],ix[1],ix[2]]-.12)/.42,0,1)
if len(v)>65535: raise SystemExit('too many vertices')
lo=v.min(0); ext=float((v.max(0)-lo).max()); q=np.round((v-lo)/ext*65535-32768).astype('<i2'); a=np.round(op*255).astype('u1'); vb=np.zeros(len(v),dtype=[('p','<i2',3),('a','u1'),('b','u1')]); vb['p']=q; vb['a']=a
open('public/models/cave.bin','wb').write(struct.pack('<II4f',len(v),len(f),*lo,ext)+vb.tobytes()+f.astype('<u2').tobytes()); print('cave',len(v),len(f),(24+len(v)*8+len(f)*6)//1024,'KB')
