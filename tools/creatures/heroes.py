from sdf import *

def quad_rig(m, hipY, hipZ, chY, chZ, neck, head, jaw, legF, legH, tail, ear, midY=None):
    """Shared four-legged skeleton so every quadruped can use one animator."""
    m.bone('root', None, (0, 0, 0)); m.bone('hips', 'root', (0, hipY, hipZ))
    m.bone('spine', 'hips', (0, midY or (hipY+chY)/2, (hipZ+chZ)/2)); m.bone('chest', 'spine', (0, chY, chZ))
    m.bone('neck', 'chest', neck); m.bone('head', 'neck', head); m.bone('jaw', 'head', jaw)
    m.bone('earL', 'head', ear, sym=True)
    for n, L, par in (('f', legF, 'chest'), ('h', legH, 'hips')):
        m.bone(n+'UL', par, L[0], sym=True); m.bone(n+'LL', n+'UL', L[1], sym=True); m.bone(n+'PL', n+'LL', L[2], sym=True)
    p = 'hips'
    for i, t in enumerate(tail): m.bone(f'tail{i+1}', p, t); p = f'tail{i+1}'

def fox():
    m = Model('fox'); O='#DE7630'; D='#BA5520'; W='#FFF1DC'; K='#38231F'
    legF=[(.105,.44,.20),(.112,.25,.185),(.115,.07,.20)]; legH=[(.11,.44,-.22),(.125,.27,-.20),(.12,.08,-.27)]
    tail=[(0,.47,-.33),(0,.50,-.50),(0,.56,-.68),(0,.66,-.84),(0,.80,-.95)]
    quad_rig(m,.46,-.20,.47,.17,(0,.55,.27),(0,.70,.36),(0,.665,.45),legF,legH,tail,(.105,.90,.33))
    g=m.group('body',.0125,9000,k=.09); g.fur=.55
    def paint(v,n,c,f):
        x,y,z=v.T; j=(noise3(v,22)-.5)*.045
        # cream bib, belly, cheeks and muzzle; dark socks; white tail tip
        chest=ss(.03,.08,(z-.16)-(np.abs(x)*1.35)+j)*ss(.72,.62,y)*ss(.30,.36,y+j)
        belly=ss(.38,.335,y+j)*ss(.28,.32,y)*ss(-.26,-.18,z)*(np.abs(x)<.085)
        hd=ss(.60,.66,y)*ss(.22,.3,z)
        cheek=hd*ss(.0,.045,(.735-y)+(np.abs(x)-.09)*.75+j*.8+(z-.5)*.35)
        c=mix(c,W,np.clip(np.maximum(np.maximum(chest,belly),cheek),0,1))
        brow=hd*ss(.034,.012,np.hypot((np.abs(x)-.080)*.8,(y-.878)*1.5))*ss(.35,.45,z); c=mix(c,W,brow*.85)
        sock=ss(.265,.205,y+j)*(z>-.34)*(np.abs(x)>.03); c=mix(c,K,sock)
        tip=ss(.80,.86,-z+(y-.70)*.45+j*1.6)*(z<-.5); c=mix(c,W,tip)
        back=ss(.52,.60,y+j)*ss(.2,.1,z)*(z>-.35)*(np.abs(x)<.2); c=mix(c,D,back*.45)
        f=f*(1-.75*sock); f=np.where(z<-.38,1.0,f); f=np.where((chest>.4),.8,f); f=np.where((y<.42)&(np.abs(x)>.05)&(chest<.3)&(z>-.36),f*.55,f); f=np.where((y>.50)&(y<.66)&(z>.12)&(z<.40),f*.45,f); f=f*(1-.75*hd*ss(.44,.52,z))
        ear=(y>.90)&(z<.42); f=np.where(ear,.25,f)
        return c,f
    g.paint=paint
    g.ell('hips',(0,.455,-.19),(.145,.155,.18),O).ell('spine',(0,.455,0),(.13,.14,.2),O).ell('chest',(0,.475,.17),(.145,.165,.16),O)
    g.cone('neck',(0,.52,.23),(0,.66,.33),.125,.115,O)
    g.ell('head',(0,.765,.36),(.185,.165,.165),O,k=.06)
    g.ell('head',(.122,.712,.365),(.10,.078,.085),O,sym=True,k=.05); g.cone('head',(.16,.70,.34),(.232,.655,.30),.055,.008,O,sym=True,k=.05)      # cheek ruffs
    g.cone('head',(0,.728,.43),(0,.708,.60),.085,.032,O,k=.06)          # pointed muzzle
    g.cone('earL',(.102,.865,.335),(.165,1.09,.31),.082,.014,O,sym=True,flat=((.18,0,1),.42),k=.03)
    g.chain(['fUL','fLL','fPL'],legF+[(.115,.045,.225)],[.072,.05,.043,.047],O,sym=True,k=.05)
    g.ell('fPL',(.115,.038,.232),(.052,.04,.066),O,sym=True,k=.03)
    g.ell('hUL',(.105,.40,-.20),(.075,.125,.115),O,sym=True,k=.06)
    g.chain(['hUL','hLL','hPL'],legH+[(.12,.045,-.235)],[.075,.052,.042,.046],O,sym=True,k=.05)
    g.ell('hPL',(.12,.038,-.225),(.05,.04,.068),O,sym=True,k=.03)
    g.chain([f'tail{i}' for i in range(1,6)],tail+[(0,.96,-1.0)],[.06,.105,.145,.15,.115,.02],O,k=.07)
    e=m.group('earin',.007,500,k=.02); e.cone('earL',(.110,.89,.372),(.162,1.045,.340),.046,.006,'#4A2B26',sym=True,flat=((.18,0,1),.16))
    m.jaw((0,.674,.43),(0,.672,.560),.054,.027,W); m.lips(g,[(0,.688,.626),(.018,.680,.604),(.040,.678,.555),(.066,.684,.500),(.098,.706,.462)],philtrum=(0,.704,.632))
    n=m.group('nose',.004,400,gloss=.9); n.ell('head',(0,.724,.628),(.028,.022,.022),'#2A1B1C')
    s=m.group('scarf',.008,2600,k=.03,gloss=.05); T='#1F8F8B'
    s.tor('neck',(0,.578,.275),.142,.040,T,rot=(-30,0,0),sc=(1.06,1.2,1.12)); s.tor('neck',(.004,.552,.268),.146,.032,'#1B8480',rot=(-24,0,4),sc=(1.05,1.15,1.1))
    s.chain(['chest'],[(.085,.545,.41),(.115,.45,.425),(.125,.34,.405)],[.03,.043,.055],T,flat=((.2,0,1),.35))
    s.ell('chest',(.085,.553,.412),(.042,.038,.034),'#177571')
    def sp(v,n,c,f):
        t=(v[:,2]>.33)&(v[:,0]>.05)&(v[:,1]<.53); band=t*ss(.42,.40,v[:,1])*ss(.375,.385,v[:,1]); a=np.arctan2(v[:,0],v[:,2]-.27); band2=0*a
        c=mix(c,'#F2C25B',np.clip(band+band2*.9,0,1)); rib=.5+.5*np.sin(a*60)*(~t); return c*(.9+.12*rib)[:,None],f
    s.paint=sp
    m.eye('head',(.090,.782,.470),.060,iris='#D98A1E',tilt=.04,yaw=.40,lid='#D96A24')
    m.meta.update(kind='quad',height=1.0,furLen=.055,furTint=1.25); m.bake(OUT)

def cat():
    m = Model('cat'); O='#5C5874'; D='#3C3950'; W='#FBF3EE'
    legF=[(.085,.40,.16),(.09,.22,.15),(.092,.06,.165)]; legH=[(.09,.40,-.20),(.10,.24,-.18),(.10,.07,-.24)]
    tail=[(0,.44,-.29),(0,.52,-.42),(0,.66,-.52),(0,.82,-.56),(0,.96,-.52)]
    quad_rig(m,.42,-.17,.42,.14,(0,.49,.22),(0,.62,.29),(0,.60,.40),legF,legH,tail,(.10,.84,.29))
    g=m.group('body',.0115,9000,k=.07); g.fur=.38
    def paint(v,n,c,f):
        x,y,z=v.T; j=(noise3(v,24)-.5)*.04; ax=np.abs(x)
        strip=ss(.35,.8,np.sin(z*46+ax*10+j*60))*ss(.40,.48,y)*(z<.17)*(y<.62)
        ts=ss(.2,.7,np.sin((y*1.2-z*.4)*52))*((z<-.32)|((y>.6)&(z<0)))
        hs=ss(.3,.8,np.sin(x*88))*ss(.79,.83,y)*(z>.2)*ss(.55,.40,z)*(ax<.085)
        c=mix(c,D,np.clip(strip*.8+ts*.8+hs*.8,0,1))
        chest=ss(.0,.06,(z-.15)-ax*1.0+j)*ss(.60,.52,y)*ss(.16,.26,y)*(z>.1)
        muz=ss(.095,.065,np.hypot(ax*.95,(y-.632)*1.05)+j*.35)*ss(.38,.43,z)
        blaze=ss(.026,.012,ax+(y-.70)*.12+j*.2)*ss(.40,.46,z)*(y>.65)*ss(.83,.76,y)
        belly=ss(.35,.30,y+j)*ss(.16,.22,y)*(ax<.09)
        paw=ss(.115,.075,y+j)*(ax>.02)*(z>-.4)
        c=mix(c,W,np.clip(np.maximum.reduce([chest,muz,blaze,belly,paw]),0,1))
        f=np.where(chest>.4,.75,f); f=f*(1-.6*paw); f=f*(1-.85*ss(.36,.44,z)*(y>.55)); f=np.where((y>.82)&(z>0),.18,f); f=np.where((z<-.32),.42,f)
        return c,f
    g.paint=paint
    g.ell('hips',(0,.41,-.165),(.115,.13,.15),O).ell('spine',(0,.41,0),(.1,.115,.18),O).ell('chest',(0,.425,.14),(.112,.13,.13),O)
    g.cone('neck',(0,.47,.19),(0,.60,.27),.095,.095,O)
    g.ell('head',(0,.70,.30),(.182,.152,.155),O,k=.05)
    g.ell('head',(.10,.655,.33),(.09,.075,.09),O,sym=True,k=.05)
    g.ell('head',(.034,.632,.445),(.042,.034,.036),W,sym=True,k=.03)
    g.ell('head',(0,.655,.425),(.04,.035,.045),W,k=.03)
    g.cone('earL',(.098,.80,.295),(.142,.955,.28),.072,.014,O,sym=True,flat=((.2,0,1),.4),k=.03)
    g.ell('earR',(-.178,.915,.29),(.024,.02,.05),O,cut=True,k=.004)       # the notch: she will not say how
    g.chain(['fUL','fLL','fPL'],legF+[(.092,.04,.185)],[.06,.044,.04,.044],O,sym=True,k=.045)
    g.ell('fPL',(.092,.036,.192),(.048,.037,.058),O,sym=True,k=.03)
    g.ell('hUL',(.088,.365,-.17),(.066,.11,.10),O,sym=True,k=.05)
    g.chain(['hUL','hLL','hPL'],legH+[(.10,.04,-.21)],[.065,.046,.038,.042],O,sym=True,k=.045)
    g.ell('hPL',(.10,.036,-.20),(.045,.037,.06),O,sym=True,k=.03)
    g.chain([f'tail{i}' for i in range(1,6)],tail+[(0,1.0,-.42)],[.042,.044,.045,.046,.046,.032],O,k=.04)
    e=m.group('earin',.006,500,k=.02); e.cone('earL',(.102,.818,.315),(.138,.925,.300),.044,.007,'#E9A6A6',sym=True,flat=((.2,0,1),.3))
    m.jaw((0,.600,.402),(.056,.024,.056),.030,0,W); m.lips(g,[(0,.618,.476),(.020,.604,.474),(.046,.603,.460),(.070,.616,.436),(.090,.638,.418)],philtrum=(0,.648,.480),col='#2B2333')
    n=m.group('nose',.0035,300,gloss=.7); n.ell('head',(0,.662,.474),(.018,.012,.012),'#E58A8F')
    # whiskers
    for sx in (1,-1):
        for i,a in enumerate((.10,.0,-.10)):
            w=m.group('wh',.0045,60,k=0) if False else None
            p0=V(sx*.055,.635+a*.12,.455); p1=V(sx*.235,.64+a*.55,.43); up=V(0,.0022,0)
            m.sheet([p0-up,p0+up,p1],[[0,1,2]],[[1,1,1]]*3,[{'head':1}]*3)
    s=m.group('bandana',.008,1500,k=.02); T='#F0B23A'
    s.tor('neck',(0,.512,.222),.116,.030,T,rot=(-32,0,0),sc=(1.06,1.2,1.14))
    s.cone('chest',(0,.485,.318),(0,.36,.335),.088,.012,T,flat=((0,.12,1),.28))
    s.paint=lambda v,n,c,f:(mix(c,'#C8452F',ss(.0085,.004,np.hypot((v[:,0]+.5)%.04-.02,(v[:,1])%.04-.02))),f)
    m.eye('head',(.083,.712,.408),.063,iris='#B7D63C',slit=1,tilt=.03,yaw=.36,lid='#4C4862')
    m.meta.update(kind='quad',height=.95,furLen=.038,furTint=1.25); m.bake(OUT)

def unicorn():
    m = Model('unicorn'); O='#F7EEF1'; PK='#F0C2C4'; M1='#8E7BD6'; M2='#5FC7CF'
    legF=[(.16,.72,.30),(.17,.42,.29),(.17,.15,.30)]; legH=[(.165,.74,-.34),(.18,.46,-.32),(.175,.16,-.40)]
    tail=[(0,.90,-.52),(0,.88,-.66),(0,.72,-.78),(0,.52,-.84),(0,.34,-.84)]
    quad_rig(m,.78,-.30,.80,.26,(0,.98,.42),(0,1.30,.56),(0,1.17,.70),legF,legH,tail,(.11,1.53,.49))
    m.bone('mane1','neck',(0,1.12,.36)); m.bone('mane2','head',(0,1.52,.55)); m.bone('bagL','spine',(.24,.80,-.02),sym=True)
    g=m.group('body',.02,8500,k=.13); g.fur=.22
    def paint(v,n,c,f):
        x,y,z=v.T; ax=np.abs(x); j=(noise3(v,14)-.5)*.05
        muz=ss(.70,.80,z+(1.2-y)*.25)*(y>1.0); c=mix(c,PK,muz*.8)
        c=mix(c,'#D9CDE8',ss(.62,.45,y+j)*(y>.3)*.5+ss(.9,1.05,-n[:,1]+.0)*0)
        rosy=ss(.075,.02,np.hypot(y-1.215,z-.70))*(ax>.07); c=mix(c,'#F4A9B0',rosy*.6)
        spot=ss(.70,.76,noise3(v,16,3))*ss(.70,.85,y)*(z<-.12)*(y<1.1); c=mix(c,'#D7C7EE',spot*.9)
        f=f*(1-muz); f=np.where(y<.30,1.0*ss(.09,.15,y),f)
        return c,f
    g.paint=paint
    g.ell('hips',(0,.80,-.28),(.225,.225,.25),O).ell('spine',(0,.785,0),(.215,.215,.28),O).ell('chest',(0,.80,.24),(.215,.235,.22),O)
    g.cone('neck',(0,.90,.32),(0,1.24,.52),.175,.125,O,k=.12)
    g.ell('head',(0,1.37,.58),(.185,.185,.19),O,k=.08); g.ell('head',(.09,1.29,.60),(.10,.09,.10),O,sym=True,k=.07)
    g.cone('head',(0,1.30,.66),(0,1.225,.815),.128,.092,O,k=.08)
    g.ell('head',(.045,1.235,.875),(.03,.025,.03),PK,sym=True,k=.04)
    g.cone('earL',(.10,1.48,.50),(.150,1.645,.485),.048,.014,O,sym=True,flat=((.3,0,1),.5),k=.03)
    g.chain(['fUL','fLL','fPL'],legF+[(.17,.10,.31)],[.115,.078,.068,.08],O,sym=True,k=.08)
    g.ell('hUL',(.15,.70,-.32),(.12,.18,.17),O,sym=True,k=.09)
    g.chain(['hUL','hLL','hPL'],legH+[(.175,.10,-.385)],[.12,.082,.068,.08],O,sym=True,k=.08)
    for b,z in (('fPL',.31),('hPL',-.385)): g.ell(b,(.172,.13,z),(.098,.075,.10),O,sym=True,k=.05,fur=1.)
    h=m.group('hoof',.01,900,gloss=.35)
    for b,z in (('fPL',.325),('hPL',-.37)): h.cone(b,(.172,.035,z),(.172,.10,z-.01),.09,.07,'#C79A4B',sym=True); 
    hn=m.group('horn',.006,1400,gloss=.6,glow=.25)
    a=V(0,1.50,.66); b=V(0,1.92,.86); ax=(b-a)/np.linalg.norm(b-a); u=V(1,0,0); w=np.cross(ax,u)
    def horn(P,a=a,b=b,ax=ax,u=u,w=w):
        q=P-a; t=q@ax; L=np.linalg.norm(b-a); tt=np.clip(t/L,0,1); r=.042*(1-tt)+.004
        th=np.arctan2(q@w,q@u); rad=np.linalg.norm(q-t[...,None]*ax,axis=-1); r=r*(1+.13*np.sin(th+tt*30))
        return np.maximum(rad-r,np.maximum(-t-.02,t-L))*.7
    hn.fn('head',horn,(-.06,1.46,.6),(.06,1.95,.9),'#FFD98A',k=0)
    hn.paint=lambda v,n,c,f,a=a,ax=ax:(mix(c,"#FFF6DE",ss(0,.42,(v-a)@ax)),f)
    r=m.group('hair',.014,5200,k=.045,wsoft=.05,sheen=.6)
    rng=np.random.default_rng(4)
    def lock(bones,p,rad,k=.03): r.chain(bones,p,rad,M1,k=k,fur=0)
    # crest of the mane: overlapping locks falling to the left, forelock over the brow
    for i in range(9):
        t=i/8; y=1.55-.62*t; z=.52-.27*t; s=1 if i%4 else -1
        x0=.02*s; ln=.26+.09*np.sin(i*2.1); bone=['mane2'] if t<.35 else ['mane1']
        lock(bone,[(x0,y+.02,z-.05),(x0+s*.13,y-.05,z-.09),(x0+s*.185,y-ln*.6,z-.06+rng.uniform(-.02,.02)),(x0+s*.15,y-ln,z-.02)],[.065,.066,.05,.012])
    lock(['mane2'],[(0,1.57,.52),(.06,1.59,.66),(.115,1.50,.74),(.13,1.40,.745)],[.06,.052,.036,.01])
    lock(['mane2'],[(0,1.57,.50),(-.04,1.61,.62),(-.105,1.54,.70),(-.14,1.45,.70)],[.055,.045,.03,.01])
    for k in range(5):
        a0=(k-2)*.045; T=[(a0*.5+p[0],p[1]+(.02 if k%2 else 0),p[2]) for p in tail]+[(a0*1.4,.18+.05*(k%2),-.76)]
        r.chain([f'tail{i}' for i in range(1,6)],T,[.045,.062,.072,.065,.045,.008],M1,k=.03)
    def hp(v,n,c,f):
        y=v[:,1]; tl=v[:,2]<-.45; t=np.where(tl,ss(.85,.25,y),ss(1.6,1.0,y-np.abs(v[:,0])*.6)); t=np.clip(t+(noise3(v,11)-.5)*.5,0,1)
        c=mix(c,M2,t); c=mix(c,'#F6B7D8',ss(.62,.9,noise3(v*V(3,.7,3),9,5))*.55); return c,f
    r.paint=hp
    m.jaw((0,1.180,.66),(0,1.152,.812),.074,.060,PK); m.lips(g,[(0,1.168,.900),(.040,1.150,.882),(.074,1.150,.830),(.098,1.166,.770),(.118,1.198,.722)],r=.0065,col='#8A4A5C')
    nn=m.group('nostril',.006,200); nn.ell('head',(.042,1.25,.898),(.011,.014,.01),'#B07880',sym=True)
    b=m.group('bags',.013,2600,k=.012); L='#9A5B34'
    b.box('spine',(0,1.0,-.02),(.15,.028,.13),'#C64A55',rd=.025); 
    b.box('bagL',(.285,.79,-.02),(.062,.115,.135),L,rd=.035,sym=True); b.box('bagL',(.30,.85,-.02),(.062,.06,.145),'#B87443',rd=.03,sym=True)
    b.tor('spine',(0,.79,-.02),.228,.013,'#6B3C22',rot=(0,0,90),sc=(1,1,1))
    b.cone('spine',(-.23,1.075,-.03),(.23,1.075,-.03),.068,.068,'#4C8C7A')   # bedroll: she over-packs
    b.ell('bagL',(.35,.835,-.02),(.012,.018,.018),'#F0C860',sym=True)
    b.paint=lambda v,n,c,f:(mix(c,'#F3DFA8',(ss(.012,.006,np.abs(np.abs(v[:,0])-.17))*(v[:,1]>1.02))),f)
    fl=m.group('garland',.008,1500,k=.004)
    for i in range(9):
        a1=i/9*2*np.pi; cx,cz=.192*np.cos(a1),.205*np.sin(a1); p=(cx,.98+cz*-.62,.40+cz*.86); col=['#FF8FA3','#FFD45E','#FFFFFF','#8FB8FF'][i%4]
        for q in range(5): t=q/5*6.283; fl.ell('neck',(p[0]+.03*np.cos(t),p[1]+.03*np.sin(t),p[2]+.015),(.022,.022,.016),col)
        fl.ell('neck',(p[0]*1.05,p[1],p[2]+.024),(.016,.016,.018),'#F7B733')
    m.eye('head',(.134,1.385,.672),.078,iris='#5A63D8',lash=1.6,tilt=-.10,yaw=.62,lid='#EBDCE3')
    m.meta.update(kind='quad',height=1.65,furLen=.05,furTint=1.02,furRoot=.84); m.bake(OUT)

def fairy():
    m = Model('fairy'); SK='#BC8058'; SKD='#97592F'; H='#FFF3D2'; G='#7BA83A'; G2='#4F7F2B'
    m.bone('root',None,(0,0,0)); m.bone('hips','root',(0,.36,0)); m.bone('spine','hips',(0,.42,0)); m.bone('chest','spine',(0,.49,0)); m.bone('neck','chest',(0,.565,0)); m.bone('head','neck',(0,.60,0)); m.bone('jaw','head',(0,.62,.08))
    m.bone('hair','head',(0,.78,-.02)); m.bone('hat','head',(.05,.95,0))
    A=[(.082,.54,0),(.165,.455,0),(.235,.37,.02)]; Lg=[(.045,.34,0),(.052,.20,.012),(.055,.055,-.005)]
    m.bone('aUL','chest',A[0],sym=True); m.bone('aLL','aUL',A[1],sym=True); m.bone('aHL','aLL',A[2],sym=True)
    m.bone('lUL','hips',Lg[0],sym=True); m.bone('lLL','lUL',Lg[1],sym=True); m.bone('lFL','lLL',Lg[2],sym=True)
    m.bone('wingUL','chest',(.02,.53,-.055),sym=True); m.bone('wingDL','chest',(.02,.49,-.055),sym=True)
    g=m.group('body',.0062,6500,k=.03)
    g.ell('hips',(0,.365,0),(.062,.05,.048),SK).ell('chest',(0,.485,0),(.062,.065,.046),SK).cone('neck',(0,.53,0),(0,.62,0),.026,.028,SK)
    g.ell('head',(0,.735,.012),(.150,.143,.137),SK,k=.03); g.ell('head',(.062,.675,.055),(.062,.05,.055),SK,sym=True,k=.04); g.ell('head',(0,.652,.06),(.05,.04,.05),SK,k=.04)
    g.ell('head',(0,.696,.146),(.011,.010,.012),SK,k=.014)
    g.cone('head',(.125,.715,-.0),(.235,.775,-.045),.036,.006,SK,sym=True,flat=((.3,.2,1),.45),k=.02)
    g.chain(['aUL','aLL','aHL'],A+[(.262,.335,.03)],[.026,.021,.017,.018],SK,sym=True,k=.02); g.ell('aHL',(.262,.335,.033),(.023,.026,.018),SK,sym=True,k=.012); g.cone('aHL',(.25,.345,.045),(.243,.335,.066),.009,.007,SK,sym=True,k=.008)
    g.chain(['lUL','lLL','lFL'],Lg+[(.055,.04,.0)],[.036,.028,.02,.02],SK,sym=True,k=.02)
    def paint(v,n,c,f):
        x,y,z=v.T; ax=np.abs(x); fr=ss(.62,.72,noise3(v,95,2))*ss(.045,.02,np.abs(y-.69))*(z>.09)*(ax>.02)*(ax<.115)
        c=mix(c,SKD,fr*.6); ch=ss(.045,.01,np.hypot(ax-.088,(y-.678)*1.2))*(z>.05); c=mix(c,'#D9695A',ch*.55)
        c=mix(c,'#C97B5B',ss(.17,.23,ax)*(y>.7)*.5); return c,f*0
    g.paint=paint
    b=m.group('boots',.006,1100,k=.015,gloss=.15); b.cone('lFL',(.055,.12,.0),(.055,.04,.0),.034,.03,'#7A4630',sym=True); b.ell('lFL',(.055,.03,.022),(.032,.028,.052),'#7A4630',sym=True); b.cone('lFL',(.055,.034,.06),(.055,.06,.092),.016,.006,'#7A4630',sym=True); b.tor('lFL',(.055,.128,0),.032,.010,'#D9A85B',sym=True)
    d=m.group('dress',.0058,4200,k=.006,wsoft=.03)
    d.ell('chest',(0,.478,0),(.071,.07,.056),G,k=.03); d.ell('hips',(0,.385,0),(.075,.055,.06),G,k=.03)
    for ring,(n,r0,y0,y1,out,col) in enumerate([(7,.05,.40,.245,.108,G2),(7,.045,.42,.29,.10,G)]):
        for i in range(n):
            a=(i+.5*ring)/n*2*np.pi; s,c=np.sin(a),np.cos(a)
            d.cone('hips' ,(s*r0,y0,c*r0*.85),(s*out,y1,c*out*.95),.04,.006,col,flat=((s,.35,c),.24))
    for i in range(8):
        a=(i+.5)/8*2*np.pi; s,c=np.sin(a),np.cos(a); d.cone('chest',(s*.03,.545,c*.025),(s*.105,.512,c*.082),.026,.005,'#F7C843' if i%2 else '#FFDF7E',flat=((s*.5,1,c*.5),.3))
    d.tor('spine',(0,.425,0),.062,.010,'#7A4630',sc=(1.03,1,.84)); d.ell('spine',(0,.425,.057),(.014,.014,.008),'#FFD45E')
    d.paint=lambda v,n,c,f:(mix(c,'#C9E265',(ss(.30,.24,v[:,1])*.7)),f)
    h=m.group('hair',.0085,3000,k=.022); h.fur=1  # dandelion-clock hair
    h.ell('head',(0,.765,-.03),(.152,.14,.135),H); rng=np.random.default_rng(11); ga=np.pi*(3-5**.5)
    for i in range(60):
        y=1-2*(i+.5)/60; rr=np.sqrt(1-y*y); a=ga*i; dv=V(np.cos(a)*rr,y,np.sin(a)*rr)
        if (dv[2]>.40 and dv[1]<.42) or dv[1]<-.6: continue
        h.ell('hair',V(0,.77,-.035)+dv*(.128+.02*rng.random()),.042+.012*rng.random(),H,k=.03)
    for x,y,z in ((-.10,.845,.085),(-.045,.862,.115),(.02,.858,.12),(.08,.848,.10),(.128,.80,.045),(-.132,.80,.045)): h.ell('head',(x,y,z),(.036,.028,.026),H,k=.03)
    def hp(v,n,c,f):
        r=np.linalg.norm(v-V(0,.77,-.035),axis=1); up=ss(.7,.95,v[:,1]); c=mix(c,'#F2A9A0',ss(.35,.75,noise3(v,14,4))*.45); c=mix(c,'#E9B98B',ss(.80,.66,v[:,1])*.6)
        return c, np.where(v[:,2]>.09,.30,1.)
    h.paint=hp
    m.meta['mouth']='drawn'; m.gape(g,(0,.654,.14),.033,.030,lip='#E08A7C',inside='#5E1828',r=.0042)
    t=m.group('thimble',.0055,1500,gloss=.85,k=.004); C='#C9D3DC'
    t.cone('hat',(.06,.965,-.005),(.092,1.062,-.012),.066,.048,C); t.tor('hat',(.057,.957,-.005),.067,.0115,C,rot=(0,0,-18)); t.tor('hat',(.063,.979,-.005),.0665,.0065,'#E9B64D',rot=(0,0,-18))
    def tp(v,n,c,f):
        a=np.arctan2(v[:,2],v[:,0]-.06); dm=ss(.35,.75,np.sin(a*13)*np.sin(v[:,1]*330)); return mix(c,'#8493A4',dm*(v[:,1]>.985)*(v[:,1]<1.075)*.9),f
    t.paint=tp
    # dragonfly wings: veined, translucent
    def wing(bone,root,ln,wd,ang,sx):
        nu,nw=26,12; vs=[];cs=[];fs=[];gl=[]
        for i in range(nu+1):
            u=i/nu; w=wd*(np.sin(np.pi*min(1,u*.93+.07)**.8)**.75)*(.55+.45*u)
            for j in range(nw+1):
                s=j/nw*2-1; p=V(ln*u,s*w*.5+.03*u*u,-.02*np.sin(u*3)-.012*s*s); c,sn=np.cos(ang),np.sin(ang)
                q=V(p[0]*c-p[1]*sn,p[0]*sn+p[1]*c,p[2]-.09*u); vs.append(V(root[0]+q[0],root[1]+q[1],root[2]+q[2])*V(sx,1,1))
                vein=max(0,1-abs(s)*6,1-abs(abs(s)-.5)*6 if u>.15 else 0,(1-abs((u*7+abs(s)*.8)%1-.5)*5)*.7); e=1 if (abs(s)>.99 or i==nu) else 0
                k=max(vein*.6,e); cs.append(hexc('#9FEFE6')*(1-k)+hexc('#FFF6C9')*k); gl.append(.35+.5*k)
        for i in range(nu):
            for j in range(nw): a=i*(nw+1)+j; fs+=[[a,a+nw+1,a+1],[a+1,a+nw+1,a+nw+2]]
        m.sheet(vs,fs,cs,[{bone:1}]*len(vs),glow=np.array(gl,F),gloss=.5)
    for sx,su in ((1,'L'),(-1,'R')): wing('wingU'+su,(.02,.53,-.055),.44,.15,.62,sx); wing('wingD'+su,(.02,.49,-.055),.32,.12,-.18,sx)
    m.eye('head',(.064,.735,.110),.050,iris='#3FA66B',lash=1,tilt=-.02,yaw=.36,lid=SK)
    m.meta.update(kind='fairy',height=1.05,furLen=.065,furTint=1.08,furRoot=.7); m.bake(OUT)

OUT=os.path.join(os.path.dirname(__file__),'../../public/models')
if __name__=='__main__':
    import sys
    from concurrent.futures import ProcessPoolExecutor
    names=sys.argv[1:] or ['fox','cat','unicorn','fairy']
    with ProcessPoolExecutor(4) as ex:
        for f in [ex.submit(globals()[n]) for n in names]: f.result()
