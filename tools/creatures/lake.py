"""The people of the lake. Each of the mer-folk takes after a different freshwater creature:
Fathom a veil-tailed koi, Eft a newt, Brill a perch, Marl an old carp, Wrasse a reed-warbler of a gossip."""
from sdf import *
OUT=os.path.join(os.path.dirname(__file__),'../../public/models')
sm=lambda t:t*t*(3-2*t)

class Warp:
    """Hair and hats are drawn on a standard head, then fitted to whoever is wearing them."""
    def __init__(s,o,hc,H): s.o=o; s.hc=hc; s.H=H
    def f(s,p): p=tuple(p); k=float(sm(min(1,max(0,(p[1]-1.30)/.26)))); q=s.hc(*p); return tuple(a+(b-a)*k for a,b in zip(p,q))
    def r(s,p,r): k=1+(s.H-1)*float(sm(min(1,max(0,(p[1]-1.30)/.26)))); return tuple(x*k for x in r) if hasattr(r,'__len__') else r*k
    def group(s,*a,**k): return Warp(s.o.group(*a,**k),s.hc,s.H)
    def sheet(s,*a,**k): s.o.sheet(*a,**k)
    def ell(s,b,c,r,col,**k): s.o.ell(b,s.f(c),s.r(c,r),col,**k); return s
    def tor(s,b,c,R,r,col,**k): s.o.tor(b,s.f(c),s.r(c,R),s.r(c,r),col,**k); return s
    def box(s,b,c,r,col,**k): s.o.box(b,s.f(c),r,col,**k); return s
    def cone(s,b,p,q,r1,r2,col,**k): s.o.cone(b,s.f(p),s.f(q),s.r(p,r1),s.r(q,r2),col,**k); return s
    def chain(s,b,pts,rads,col,**k): s.o.chain(b,[s.f(p) for p in pts],[s.r(p,r) for p,r in zip(pts,rads)],col,**k); return s

def fan(m,root,a0,a1,ln,wt,cols,plane='x',nu=14,nv=22,lobes=5,ruff=.04,glow=.35,lean=0.,shape=None,back=0.):
    """A ruffled, translucent fin: rays fan out from `root`, angles measured from straight down.
    `wt(u)` gives bone weights along the ray; cols = (base, middle, edge)."""
    vs=[];fs=[];cs=[];gl=[];ws=[]
    for i in range(nu+1):
        u=i/nu
        for j in range(nv+1):
            s=j/nv; a=np.radians(a0+(a1-a0)*s); sh=shape(s) if shape else np.sin(np.pi*(s*.86+.07))**.55
            r=ln*sh*u*(1-.10*(1-abs(np.sin(s*np.pi*lobes)))*u); rf=ruff*np.sin(s*np.pi*lobes*2+u*3)*u**1.3
            d=V(np.sin(a),-np.cos(a),0) if plane=='x' else V(0,-np.cos(a),-np.sin(a)) if plane=='z' else None
            if plane=='x': p=d*r+V(0,0,rf+lean*u*u*ln-back*u)
            elif plane=='z': p=d*r+V(rf,0,0)
            vs.append(V(*root)+p); ray=max(0,1-abs((s*lobes*2.5)%1-.5)*5)*.55
            c=hexc(cols[0])*(1-sm(min(1,u*1.7)))+hexc(cols[1])*sm(min(1,u*1.7)); e=sm(max(0,(u-.62)/.38)); c=c*(1-e)+hexc(cols[2])*e; c=c*(1-ray*.35*(1-e))+hexc(cols[0])*ray*.35*(1-e)
            cs.append(c); gl.append(glow*(.15+.85*e*e)*(1-.4*ray)); ws.append(wt(u,s))
    for i in range(nu):
        for j in range(nv): a=i*(nv+1)+j; fs+=[[a,a+nv+1,a+1],[a+1,a+nv+1,a+nv+2]]
    m.sheet(vs,fs,cs,ws,glow=np.array(gl,F),gloss=.6)

def mer(name,skin,skin2,tail,tail2,belly,fin,hairC,hairT,tunic,trim,iris,male=False,S=1.,headS=1.,girth=1.,finL=1.,pattern='koi',lid=None,eyeR=.053,extra=None,cheek='#EE8FA0',spot=1.,ears=True):
    m=Model(name,1.6); bw=(1.18 if male else 1.)*girth
    m.bone('root',None,(0,0,0)); m.bone('hips','root',(0,1.05,0)); m.bone('spine','hips',(0,1.15,0)); m.bone('chest','spine',(0,1.33,0)); m.bone('neck','chest',(0,1.47,.01)); m.bone('head','neck',(0,1.56,.03)); m.bone('jaw','head',(0,1.6,.13))
    m.bone('hair1','head',(0,1.80,-.08)); m.bone('hair2','hair1',(0,1.66,-.19)); m.bone('hair3','hair2',(0,1.44,-.23))
    A=[(.150*bw,1.37,0),(.262*bw,1.16,.03),(.262*bw,.97,.16)]; m.bone('aUL','chest',A[0],sym=True); m.bone('aLL','aUL',A[1],sym=True); m.bone('aHL','aLL',A[2],sym=True); m.bone('earL','head',(.145*headS,1.72,.0),sym=True)
    ty=[1.02,.84,.67,.51,.37,.25]; tr=[.142,.130,.108,.083,.060,.042]; p='hips'
    for i in range(6): m.bone(f'tail{i+1}',p,(0,ty[i],0)); p=f'tail{i+1}'
    m.bone('finL','tail6',(.02,.16,0),sym=True); m.bone('fin2L','finL',(.14,-.06,0),sym=True); m.bone('hipL','tail1',(.12,.98,-.02),sym=True); m.bone('cape1','chest',(0,1.40,-.12)); m.bone('cape2','cape1',(0,1.02,-.2)); m.bone('cape3','cape2',(0,.66,-.26))
    H=headS; hc=lambda x,y,z:(x*H,1.672+(y-1.72)*H+(H-1)*.10,.04+(z-.04)*H)
    g=m.group('body',.0115,3600,k=.06,gloss=.16)
    g.ell('head',hc(0,1.735,.045),(.152*H,.156*H,.146*H),skin); g.ell('head',hc(0,1.645,.092),((.104 if male else .096)*H,.074*H,.084*H),skin,k=.06); g.ell('head',hc(.062,1.668,.112),(.055*H,.046*H,.05*H),skin,sym=True,k=.05); g.ell('head',hc(0,1.668,.184),(.015*H,.013*H,.014*H),skin,k=.022)
    g.cone('neck',(0,1.42,.0),(0,1.60,.03),.066*bw**.5,.060*H**.5,skin); g.ell('chest',(0,1.33,.0),(.150*bw,.135,.112*girth),skin); g.ell('spine',(0,1.16,.0),(.112*girth,.12,.092*girth),skin); g.ell('chest',(.12*bw,1.385,0),(.07,.055,.06),skin,sym=True)
    ar=1.25 if male else 1.; g.chain(['aUL','aLL','aHL'],A+[(.25*bw,.925,.20)],[.050*ar,.039*ar,.028*ar,.027],skin,sym=True,k=.03)
    hx,hy,hz=.25*bw,.905,.215; g.ell('aHL',(hx,hy,hz),(.034,.038,.020),skin,sym=True,rot=(-35,0,0),k=.015)
    for i,(dx,dy,dz) in enumerate(((.026,-.040,.030),(.009,-.050,.038),(-.009,-.048,.038),(-.025,-.036,.030))): g.cone('aHL',(hx+dx*.6,hy-.01,hz+.01),(hx+dx*1.2,hy+dy,hz+dz),.0125,.0085,skin,sym=True,k=.008)
    g.cone('aHL',(hx-.02,hy+.012,hz+.012),(hx-.05,hy-.008,hz+.042),.0125,.0085,skin,sym=True,k=.01)
    def paint(v,n,c,f):
        x,y,z=v.T; ax=np.abs(x); c=mix(c,skin2,ss(1.05,1.0,y)*.6+ss(1.24,.92,y)*.32*ss(.17*bw,.24*bw,ax)); c=mix(c,skin2,ss(.58,.75,noise3(v,17,3))*.28*(y<1.6))
        c=mix(c,cheek,ss(.055*H,.0,np.hypot(ax-.094*H,(y-(1.72-.066*H))*1.3))*(z>.08)*.55)
        if male and pattern=='perch': st=ss(.55,.8,np.sin(y*46+noise3(v,9,1)*3)); c=mix(c,skin2,st*(ax>.16*bw)*(y<1.4)*.8)
        return c,f*0
    g.paint=paint
    # freckles that light up in deep water: tiny beads over brow, cheeks and shoulders
    if spot:
        fr=m.group('freckles',.0042,420,glow=.85,k=.001)
        for sx,yy,zz in ((.040,1.835,.172),(.072,1.822,.158),(.100,1.800,.136),(.125,1.772,.104)): fr.ell('head',hc(sx,yy,zz),.0082*H*spot,fin[2],sym=True)
        for a in range(4): fr.ell('aUL',(A[0][0]+.028+a*.022,1.405-a*.045,.030-a*.002),.0085*spot,fin[2],sym=True)
    # the tail
    t=m.group('tail',.0115,4200,k=.05,gloss=.72,wsoft=.05); pts=[(0,1.06,0)]+[(0,y,0) for y in ty]+[(0,.13,0)]; rr=[.112*girth]+[r*(girth if i<3 else 1) for i,r in enumerate(tr)]+[.030]
    t.chain(['hips','tail1','tail2','tail3','tail4','tail5','tail6'],pts,rr,tail,k=.06)
    def tp(v,n,c,f):
        x,y,z=v.T; a=np.arctan2(x,z); row=y*21; off=(np.floor(row)%2)*.5; k=np.maximum(7,np.round(8.)); ux=(a/6.2832*k*2+off)%1-.5; uy=row%1; sc=np.hypot(ux*1.15,uy-1.0); edge=ss(.62,.80,sc)*ss(1.05,.85,sc)
        dn=ss(1.02,.25,y); c=mix(c,tail2,dn); fb=ss(.35,.95,np.cos(a))*ss(.2,.5,y)
        if pattern=='koi': b=ss(.50,.58,noise3(v*V(1,.8,1),7.5,9)); c=mix(c,'#F4EFFB',b*.85*(1-fb*.4))
        if pattern=='newt': b=ss(.60,.66,noise3(v,24,5)); c=mix(c,'#1F6F7A',b*.9*(1-fb))
        if pattern=='perch': st=ss(.25,.6,np.sin(y*27+noise3(v,6,2)*1.6)); c=mix(c,'#26453C',st*.85*(1-fb*.8))
        if pattern=='carp': c=mix(c,'#F0C46A',ss(.3,.75,1-sc)*.65)
        if pattern=='wrasse': st=ss(.4,.7,np.sin(a*4+y*9)); c=mix(c,'#5FE0C8',st*.6)
        c=mix(c,belly,fb*.75); return mix(c,'#000000',edge*.30*(1 if pattern!='newt' else .25)),f*0
    t.paint=tp
    # tunic, woven of water-reed, with a hem of overlapping scales
    d=m.group('tunic',.0095,2200,k=.02,wsoft=.05); d.ell('chest',(0,1.325,.002),(.168*bw,.118,.128*girth),tunic,k=.05); d.cone('spine',(0,1.27,0),(0,1.06,0),.128*girth**.5,.122*girth,tunic,k=.05); d.cone('chest',(.085*bw,1.40,.0),(.155*bw,1.40,.0),.060,.056,tunic,sym=True,k=.05); d.ell('neck',(0,1.49,.03),(.085,.075,.09),tunic,cut=True,k=.02)
    for ring,(n_,y0,y1,out,co) in enumerate(((11,1.07,.90,.172,trim),(11,1.09,.96,.158,tunic))):
        for i in range(n_):
            a=(i+.5*ring)/n_*6.2832; s,c=np.sin(a),np.cos(a); d.cone(('hips','tail1'),(s*.122*girth,y0+.02,c*.116*girth),(s*(out+.012)*girth,y1-.02,c*(out+.012)*girth),.050,.010,co,flat=((s,.30,c),.24),k=.008)
    d.tor('spine',(0,1.085,0),.126*girth,.013,trim,k=.006); d.tor('spine',(0,1.105,0),.124*girth,.008,trim,k=.006)
    def dp(v,n,c,f): w=np.sin(v[:,1]*150+np.sin(np.arctan2(v[:,0],v[:,2])*14)*1.6); c=mix(c,trim,ss(.3,.9,w)*.22*(v[:,1]>1.1)); return mix(c,'#000000',ss(.2,-.8,w)*.12),f*0
    d.paint=dp
    cl=m.group('clasp',.0055,240,gloss=.85,k=.006); cl.ell('chest',(0,1.372,.128*girth),(.030,.030,.014),'#FFE9C9'); cl.ell('spine',(0,1.092,.132*girth),(.034,.026,.014),'#FFE9C9')
    # fins
    for s_,b in ((1,'L'),(-1,'R')):
        flip=lambda a:s_*a
        fan(m,(s_*.012,.17,0),flip(-6),flip(72),.66*finL,lambda u,s,b=b:{'tail6':(1-u)**2+1e-3,'fin'+b:2*u*(1-u)+1e-3,'fin2'+b:u*u+1e-3},fin,lobes=5,ruff=.05*finL,lean=-.05,shape=lambda s:(.62+.38*np.sin(np.pi*min(1,s*1.1)))*(.55+.45*np.sin(np.pi*(s*.80+.20))**.5))
        fan(m,(s_*.115*girth,1.0,-.02),flip(8),flip(62),.36*finL,lambda u,s,b=b:{'tail1':1-u+1e-3,'hip'+b:u+1e-3},fin,nu=9,nv=14,lobes=4,ruff=.03,back=.06)
        if ears: fan(m,hc(s_*.143,1.735,.005),flip(66),flip(154),.185*H*finL**.35,lambda u,s,b=b:{'head':(1-u)**3+1e-3,'ear'+b:1-(1-u)**3+1e-3},(skin,fin[1],fin[2]),nu=8,nv=12,lobes=3,ruff=.012,back=.07*H)
    fan(m,(0,.98,-.10*girth),6,46,.34*finL,lambda u,s:{'tail1':(1-s)*.6+1e-3,'tail2':.6*s+.4+1e-3},fin,plane='z',nu=8,nv=12,lobes=4,ruff=.02)
    hr=m.group('hair',.0095,3200,k=.032,sheen=.62); 
    def hp(v,n,c,f):
        r=np.sin(v[:,0]*70+v[:,1]*18+noise3(v,9,2)*5)*.5+.5; c=mix(c,hairT,ss(1.72,1.18,v[:,1]-.6*np.maximum(0,-v[:,2]-.2))*.95); return mix(c,'#FFFFFF',ss(.62,1.,r)*.16),f*0
    hr.paint=hp; extra(Warp(m,hc,H),Warp(hr,hc,H),1.,lambda *p:p,hairC,fin)
    m.meta['mouth']='drawn'; m.gape(g,hc(0,1.618,.19),.035*H,.033*H,lip=skin2 if male else '#8C3050')
    m.eye('head',hc(.064,1.712,.140),eyeR*H,iris=iris,lash=.5 if male else 1.5,yaw=.31,lid=lid or skin2,tilt=.02,white='#FBFFFB',glow=.22); m.meta.update(kind='mer',height=1.95,furLen=0); m.bake(OUT)

def lock(h,sx,pts,r,c): h.chain(['head','hair1','hair2','hair3'],[(sx*x,y,z) for x,y,z in pts],r,c,k=.03)

def fathom():
    def ex(m,h,H,hc,C,fin):
        h.ell('head',(0,1.785,-.012),(.168,.142,.150),C); h.ell('head',(0,1.72,-.07),(.160,.165,.11),C)
        for s in (1,-1):
            h.chain(['head']*3,[(s*.008,1.905,.085),(s*.092,1.872,.130),(s*.155,1.775,.100),(s*.166,1.68,.05)],[.024,.040,.042,.034],C,k=.03)
            lock(h,s,[(.150,1.73,.0),(.205,1.58,-.05),(.215,1.36,-.10),(.250,1.12,-.07)],[.045,.042,.034,.012],C); lock(h,s,[(.09,1.72,-.13),(.13,1.50,-.24),(.11,1.22,-.31),(.17,.92,-.30)],[.070,.062,.046,.014],C)
        lock(h,1,[(0,1.72,-.15),(0,1.46,-.27),(.02,1.14,-.36),(-.03,.80,-.36)],[.08,.075,.055,.016],C); lock(h,1,[(.05,1.80,-.13),(.06,1.62,-.27),(.05,1.40,-.36),(.10,1.16,-.42)],[.06,.05,.036,.012],C)
        # crown: a fan of river-mussel shell and pearls
        c=m.group('crown',.0055,1100,gloss=.9,glow=.10,k=.010)
        for i in range(7): a=(i-3)*.30; c.cone('head',(np.sin(a)*.118,1.862-.020*abs(i-3),.045+np.cos(a)*.105),(np.sin(a)*.185,2.02-.030*abs(i-3)**1.3,.02+np.cos(a)*.115),.022,.026,'#F7D9C4' if i%2 else '#FFF2E2',flat=((np.sin(a)*.4,0,1),.35),k=.006)
        c.tor('head',(0,1.838,.025),.150,.010,'#F0C986',rot=(-14,0,0))
        p=m.group('pearls',.005,340,gloss=.95,glow=.75)
        for i in range(7): a=(i-3)*.30; p.ell('head',(np.sin(a)*.190,2.045-.030*abs(i-3)**1.3,.02+np.cos(a)*.118),.0135,'#FFF7EC')
        # keeper's keys
        k=m.group('keys',.005,500,gloss=.8); 
        for i,x in enumerate((-.03,0,.03)): k.tor('tail1',(.125+x*.4,.955,.09+x),.016,.005,'#D9A85B',rot=(0,0,90)); k.cone('tail1',(.127+x*.4,.94,.09+x),(.130+x*.5,.85-.015*i,.095+x*1.2),.0055,.0055,'#D9A85B'); k.box('tail1',(.130+x*.5,.862-.015*i,.105+x*1.2),(.004,.012,.014),'#D9A85B')
        # mantle, thin as breath
        vs=[];fs=[];cs=[];gl=[];ws=[]; nu,nv=18,20
        for i in range(nu+1):
            u=i/nu
            for j in range(nv+1):
                s=j/nv*2-1; w=.17+.30*u; a=s*1.35; y=1.425-u*1.02-.03*np.cos(s*np.pi*3)*u; vs.append(V(np.sin(a)*w,y,-np.cos(a)*(.115+.20*u)-.01+.022*np.sin(s*13)*u)); e=sm(max(0,(u-.75)/.25)); c=hexc('#8E7FD6')*(1-u)+hexc('#5FC7C9')*u; c=c*(1-e)+hexc('#EAF8FF')*e; st=max(0,1-abs((s*5)%1-.5)*9)*.3; cs.append(c*(1-st)+hexc('#DDEBFF')*st); gl.append(.06+.4*e); d={'chest':max(0,1-u*3)}; q=u*3
                for b,t in (('cape1',.5),('cape2',1.6),('cape3',2.7)): d[b]=max(0,1-abs(q-t)/1.1)
                d['cape3']+=max(0,q-2.7); d['chest']+=1e-3; ws.append(d)
        for i in range(nu):
            for j in range(nv): a=i*(nv+1)+j; fs+=[[a,a+1,a+nv+1],[a+1,a+nv+2,a+nv+1]]
        m.sheet(vs,fs,cs,ws,glow=np.array(gl,F),gloss=.5)
    mer('fathom',skin='#D9CDEB',skin2='#9C8AC8',tail='#5B46A6',tail2='#2E7F9E',belly='#E9E2F7',fin=('#6C57B8','#7FC6D8','#EFFBFF'),hairC='#C9EBD8',hairT='#4FA9A4',tunic='#3E2F78',trim='#D8B878',iris='#3FA6B8',finL=1.28,headS=1.15,extra=ex,lid='#A893CF')

def eft():
    def ex(m,h,H,hc,C,fin):
        q=lambda x,y,z:hc(x,y,z); h.ell("head",q(0,1.800,.004),(.164*H,.128*H,.150*H),C); [h.cone("head",q(x,1.885,.075),q(x2,1.825,.172),.034*H,.012*H,C,k=.03) for x,x2 in ((-.055,-.085),(.0,-.022),(.05,.048),(.09,.115))]
        for x,y,z,x2,y2,z2,r in ((-.02,1.88,.06,-.06,2.02,.10,.045),(.05,1.89,.05,.10,2.00,.08,.042),(-.09,1.86,.03,-.17,1.96,.04,.040),(.11,1.84,.02,.20,1.92,.0,.036),(0,1.88,-.04,.03,2.04,-.10,.046),(-.06,1.85,-.09,-.10,1.96,-.20,.044),(.07,1.83,-.09,.13,1.90,-.21,.042),(0,1.77,-.13,.0,1.76,-.27,.05),(-.10,1.76,-.08,-.19,1.75,-.18,.040),(.11,1.75,-.08,.20,1.72,-.17,.040)): h.cone('hair1',q(x,y,z),q(x2,y2,z2),r*H*1.12,.020*H,C,k=.045)
        # axolotl gills: three feathery plumes a side
        gl=m.group('gills',.0062,2000,glow=.30,k=.008)
        for s,b in ((1,'earL'),(-1,'earR')):
            for (ang,ln) in ((62,.20),(24,.235),(-12,.19)):
                a=np.radians(ang); d=V(np.cos(a),np.sin(a),-.30); o=V(*q(.142,1.725+ang*.0009,.0)); pts=[o+d*ln*H*t+V(0,.035*np.sin(t*2.6),0)*H for t in (0,.35,.7,1)]
                gl.chain([b],[V(s,1,1)*p for p in pts],[.021*H,.017*H,.012*H,.006*H],'#E8607C',k=.012); up=V(-np.sin(a),np.cos(a),0)
                for i in range(7):
                    t=.16+i*.125; p=o+d*ln*H*t+V(0,.035*np.sin(t*2.6),0)*H
                    for w in (1,-1): e=p+(up*w*.055+d*.022)*H*(1.15-t*.7); gl.cone(b,V(s,1,1)*p,V(s,1,1)*e,.0085*H,.0045*H,'#FFA6B4',k=.006)
        sat=m.group('satchel',.0075,600,k=.012); sat.ell('hips',(-.155,1.02,.05),(.052,.062,.040),'#7C9A5A'); sat.ell('hips',(-.160,1.05,.056),(.054,.036,.042),'#5F7E46'); sat.ell('hips',(-.170,1.035,.095),.011,'#FFE9C9')
    mer('eft',skin='#FBC39A',skin2='#E88A54',tail='#F08A45',tail2='#D9583C',belly='#FFE6B8',fin=('#E8704A','#FFB26B','#FFF0C0'),hairC='#8A3B52',hairT='#C95A5E',tunic='#2F8C8C',trim='#F4DE9A',iris='#2FA59A',headS=1.42,girth=.92,finL=.80,pattern='newt',eyeR=.056,extra=ex,ears=False,lid='#E88A54',spot=1.15)

def brill():
    def ex(m,h,H,hc,C,fin):
        h.ell('head',(0,1.79,-.02),(.160,.130,.145),C); h.ell('head',(0,1.72,-.07),(.150,.135,.10),C)
        for i in range(7): t=i/6; a=np.radians(68-t*150); p=V(0,1.76+np.sin(a)*.135,-.01+np.cos(a)*.14); e=V(0,1.76+np.sin(a)*(.27+.05*np.sin(t*3)),-.045+np.cos(a)*.235-.05); h.cone('hair1',p,e,.040,.012,C,flat=((1,0,0),.6),k=.03)
        for s in (1,-1): lock(h,s,[(.12,1.74,-.04),(.155,1.63,-.10),(.13,1.52,-.18),(.15,1.42,-.24)],[.04,.036,.028,.010],C); h.cone('head',(s*.10,1.80,.10),(s*.155,1.69,.045),.034,.018,C); h.cone('head',(s*.035,1.822,.170),(s*.098,1.832,.142),.011,.008,'#123B40',k=.004)
        c=m.group('sash',.008,700,k=.012,gloss=.2); c.tor('chest',(0,1.27,0),.160,.016,'#D9483A',rot=(0,0,42),sc=(1.05,1,.86)); c.ell('chest',(.102,1.365,.105),(.036,.036,.016),'#FFD45E'); c.ell('chest',(.102,1.365,.118),(.018,.018,.010),'#FFF3C9')
        for y in (1.16,1.13): c.tor('aLL',(.262*1.18,y-.05,.075),.047,.008,'#FFD45E',rot=(-38,0,0),sym=True)
    mer('brill',skin='#7FC4B0',skin2='#2F7F78',tail='#B9B24A',tail2='#5E8C46',belly='#F4EBB8',fin=('#B8382C','#F0683C','#FFD27A'),hairC='#17454C',hairT='#2C8C84',tunic='#2A5560',trim='#F0B648',iris='#E09A2C',male=True,finL=1.02,headS=1.17,pattern='perch',extra=ex,cheek='#E8886A',lid='#3E8F86',spot=.9)

def marl():
    def ex(m,h,H,hc,C,fin):
        h.ell('head',(0,1.70,-.085),(.150,.12,.09),C)
        for s in (1,-1):
            lock(h,s,[(.135,1.72,-.02),(.18,1.64,-.08),(.17,1.50,-.14),(.21,1.38,-.16)],[.040,.040,.032,.012],C); h.cone('head',(s*.030,1.812,.176),(s*.115,1.835,.135),.017,.012,C,k=.01)
            h.chain(['head','head','jaw','jaw'],[(s*.012,1.640,.178),(s*.075,1.622,.165),(s*.150,1.56,.150),(s*.185,1.44,.17)],[.018,.017,.011,.005],C,k=.012)
        for x,y,z,r in ((0,1.33,.21,.05),(.05,1.38,.185,.045),(-.055,1.37,.19,.045),(.085,1.45,.15,.036),(-.085,1.45,.15,.036)): h.cone('jaw',(x*.7,1.585,.125),(x,y,z),r,.012,C,k=.035)
        sp=m.group('specs',.0042,900,gloss=.7,k=.003); 
        for s in (1,-1): sp.tor('head',(s*.066,1.712,.195),.049,.0055,'#D9A85B',rot=(90,s*14,0)); sp.cone('head',(s*.112,1.722,.180),(s*.158,1.735,.03),.0045,.0045,'#D9A85B')
        sp.cone('head',(-.02,1.718,.203),(.02,1.718,.203),.0045,.0045,'#D9A85B')
        w=m.group('watch',.005,480,gloss=.8); w.ell('chest',(.06,1.16,.150),(.032,.032,.012),'#E8B85A'); w.ell('chest',(.06,1.16,.158),(.025,.025,.009),'#FFFBEA'); w.chain(['spine'],[(.06,1.19,.150),(.0,1.215,.156),(-.06,1.25,.140)],[.004]*3,'#E8B85A')
    mer('marl',skin='#C9B48A',skin2='#8A7348',tail='#A8702C',tail2='#6E4A2A',belly='#F6DFA6',fin=('#7C4E24','#D08C3C','#FFE0A0'),hairC='#C2CDB4',hairT='#7E9A78',tunic='#6E3B3B',trim='#E2C48A',iris='#6A8A3A',male=True,girth=1.16,finL=.92,headS=1.18,pattern='carp',extra=ex,lid='#8A7348',cheek='#E08A6A',spot=.7)

def wrasse():
    def ex(m,h,H,hc,C,fin):
        h.ell('head',(0,1.785,-.012),(.168,.142,.150),C); h.ell('head',(0,1.72,-.07),(.158,.155,.11),C); h.ell('hair1',(0,1.925,-.06),(.085,.075,.085),C); h.ell('hair1',(.02,2.005,-.075),(.052,.045,.052),C)
        for s in (1,-1): h.chain(['head']*3,[(s*.02,1.90,.095),(s*.10,1.860,.128),(s*.158,1.76,.09),(s*.160,1.64,.055)],[.026,.038,.036,.020],C,k=.03)
        lock(h,1,[(.03,1.90,-.13),(.12,1.80,-.26),(.20,1.60,-.34),(.32,1.42,-.36)],[.05,.045,.034,.012],C); lock(h,1,[(0,1.70,-.15),(-.03,1.50,-.25),(-.08,1.28,-.31),(-.05,1.05,-.33)],[.075,.062,.044,.014],C)
        c=m.group('comb',.0055,480,gloss=.85,k=.008)
        for i in range(5): a=(i-2)*.32; c.cone('head',(np.sin(a)*.06+.02,1.915,-.01),(np.sin(a)*.115+.02,2.02,.01),.014,.020,'#FFD9C4',flat=((0,0,1),.4))
    mer('wrasse',skin='#E9A9B6',skin2='#B86A92',tail='#D65C8E',tail2='#5A4FB0',belly='#FFE3E6',fin=('#8A4FB0','#F08AB8','#FFE6F4'),hairC='#5A3F96',hairT='#B06AD0',tunic='#2F7FA0',trim='#FFD9A0',iris='#4FA6D8',girth=1.08,finL=1.05,headS=1.17,pattern='wrasse',extra=ex,lid='#B86A92')

def turtle():
    """Old Moss. The garden on his back is planted by the game."""
    m=Model('turtle',6.); m.soft=.30; SK='#7E9468'; SD='#3A5242'; SH='#5E4A38'; BE='#D9CC9A'
    m.bone('root',None,(0,0,0)); m.bone('hips','root',(0,1.5,0)); m.bone('neck1','hips',(0,1.35,2.5)); m.bone('neck2','neck1',(0,1.5,3.2)); m.bone('head','neck2',(0,1.7,3.9)); m.bone('jaw','head',(0,1.45,4.2))
    m.bone('fUL','hips',(1.9,1.1,1.9),sym=True); m.bone('fLL','fUL',(3.3,.85,1.7),sym=True); m.bone('hUL','hips',(1.7,1.0,-2.1),sym=True); m.bone('hLL','hUL',(2.5,.8,-2.9),sym=True); m.bone('tail1','hips',(0,1.1,-3.1)); m.bone('tail2','tail1',(0,.95,-3.8))
    g=m.group('skin',.085,9000,k=.35,gloss=.22); g.ell('hips',(0,1.15,0),(2.45,.62,2.95),BE)
    g.cone('neck1',(0,1.35,2.2),(0,1.55,3.3),.72,.56,SK); g.cone('neck2',(0,1.55,3.2),(0,1.82,4.0),.56,.52,SK); 
    for i in range(4): g.tor(('neck1','neck1','neck2','neck2')[i],(0,1.42+i*.07,2.6+i*.32),.56-.02*i,.13,SK,rot=(80,0,0),k=.18)
    g.ell('head',(0,1.98,4.35),(.66,.58,.80),SK); g.ell('head',(0,1.80,4.95),(.44,.36,.42),SK,k=.3); g.ell('head',(.42,2.22,4.42),(.27,.20,.36),SK,sym=True,k=.2); g.cone('head',(0,1.86,5.30),(0,1.58,5.40),.17,.05,BE,k=.15); g.ell('jaw',(0,1.52,4.72),(.42,.20,.52),SK,k=.12)
    g.cone('fUL',(1.7,1.12,1.9),(3.3,.90,1.8),.52,.46,SK,sym=True,flat=((0,1,0),.55)); g.cone('fLL',(3.2,.90,1.8),(4.9,.62,.4),.50,.16,SK,sym=True,flat=((0,1,0),.34)); g.cone('fLL',(3.4,.88,1.4),(4.2,.7,.3),.40,.14,SK,sym=True,flat=((0,1,0),.30))
    g.cone('hUL',(1.5,1.05,-2.0),(2.5,.85,-2.9),.46,.40,SK,sym=True,flat=((0,1,0),.5)); g.cone('hLL',(2.4,.85,-2.8),(3.0,.7,-3.7),.42,.14,SK,sym=True,flat=((0,1,0),.35)); g.cone('tail1',(0,1.1,-2.8),(0,.98,-3.8),.30,.16,SK); g.cone('tail2',(0,.98,-3.7),(0,.88,-4.5),.16,.03,SK)
    def sp(v,n,c,f):
        q=noise3(v,3.4,3); w=noise3(v,6.,7); c=mix(c,SD,ss(.46,.56,q)*.85*(1-ss(.4,-.4,n[:,1])*.8)); c=mix(c,'#A9BC84',ss(.60,.72,w)*.55*(n[:,1]>0)); c=mix(c,BE,ss(-.2,-.8,n[:,1])*.7); return mix(c,'#2C3A2C',ss(.045,.0,np.abs(np.hypot(v[:,1]-1.62,0)-.02*np.sin(v[:,0]*8)))*(v[:,2]>4.62)*.8),f*0
    g.paint=sp
    m.bone('gape','head',(0,1.6,5.4)); m.gape(g,(0,1.60,5.5),.25,.20,lip='#1F2A20',r=.024,bone='gape',sink=.05,line=[(0,1.60,5.5),(.12,1.595,5.40),(.24,1.62,5.25),(.36,1.67,5.08),(.46,1.73,4.90),(.55,1.80,4.74),(.62,1.90,4.60)])
    s=m.group('shell',.075,13000,k=.22,gloss=.30); s.ell('hips',(0,1.42,-.05),(2.75,1.62,3.25),SH); s.ell('hips',(0,-.10,0),(4.,1.30,4.6),SH,cut=True,k=.25); s.tor('hips',(0,1.36,-.05),2.72,.20,SH,sc=(1,1,1.18),k=.35)
    cs=[(0,z) for z in (-2.1,-.8,.55,1.85)]+[(x*k,z) for k in (1,-1) for x,z in ((1.35,-1.55),(1.55,-.1),(1.35,1.3))]
    for x,z in cs: y=1.42+1.62*np.sqrt(max(0.,1-(x/2.75)**2-((z+.05)/3.25)**2)); s.ell('hips',(x*.98,y-.16,z),(.78,.34,.74),SH,k=.30)
    def shp(v,n,c,f):
        P=np.array(cs); d=np.sort(np.hypot(v[:,0:1]-P[None,:,0],(v[:,2:3]-P[None,:,1])*1.02),1); seam=ss(.20,.05,d[:,1]-d[:,0])*(v[:,1]>1.7); ring=np.sin(d[:,0]*19)*.5+.5; c=mix(c,'#B98A54',ss(.85,.05,d[:,0])*.85); c=mix(c,'#3A2C26',ring*.28*(v[:,1]>1.6)); c=mix(c,'#2A2220',seam*.85); mo=ss(.56,.66,noise3(v,1.9,4)*.7+noise3(v,5.,6)*.3)*ss(.25,.8,n[:,1]); return mix(c,'#5F8A3E',mo*.9),f*0
    s.paint=shp
    b=m.group('brows',.05,1400,k=.08); 
    for x in (1,-1):
        for i in range(6): t=i/5; b.cone('head',(x*(.30+.26*t),2.40-.05*t,4.78-.42*t),(x*(.42+.42*t),2.22-.22*t-.05*(i%2),5.02-.42*t),.085,.02,'#7FA05A' if i%2 else '#5F8A3E')
    for i in range(7): x=(i-3)*.11; b.cone('jaw',(x,1.40,5.0-.4*abs(x)),(x*1.5,.92+.5*abs(x),5.05-.5*abs(x)),.075,.015,'#7FA05A' if i%2 else '#5F8A3E')
    m.eye('head',(.505,2.03,4.80),.185,iris='#C98A2C',yaw=.72,lid='#6E8258',tilt=.06,lash=.5,glow=.12,white='#F7F0DA'); m.meta.update(kind='turtle',height=3.0,furLen=0); m.bake(OUT)

if __name__=='__main__':
    import sys
    from concurrent.futures import ProcessPoolExecutor
    names=sys.argv[1:] or ['fathom','eft','brill','marl','wrasse','turtle']
    with ProcessPoolExecutor(4) as ex:
        for f in [ex.submit(globals()[n]) for n in names]: f.result()
