from sdf import *
OUT=os.path.join(os.path.dirname(__file__),'../../public/models')

def folk(name, S=1., fur='#A98', belly='#FFF', dark='#543', ears='round', snout='short', cloth=None, c1='#B44', c2='#EED', hat=None, tail='stub', eye='#5A3A20', paint=None, furLen=.03, girth=1., nose='#3A2424', armw=1., eyeR=.040, headS=1.12, legs=.24, spines=False, specs=False, lid=None, extra=None, lip='#3A2229', teeth=False, whisk=None, cheek='#EE8E86'):
    """Village animals: pear-shaped, big-headed, clothed. One skeleton, many personalities."""
    m=Model(name,S); L=legs; hy=L+.04; s=lambda *p: tuple(p)
    m.bone('root',None,(0,0,0)); m.bone('hips','root',(0,hy,0)); m.bone('spine','hips',(0,hy+.10,0)); m.bone('chest','spine',(0,hy+.24,0)); m.bone('neck','chest',(0,hy+.36,.0)); m.bone('head','neck',(0,hy+.42,.01)); m.bone('jaw','head',(0,hy+.515-(.055 if snout=='beak' else .072),.045))
    HY=hy+.515; A=[(.125*girth**.5,hy+.30,0),(.215*girth**.5,hy+.19,.01),(.27*girth**.5,hy+.08,.04)]; Lg=[(.07*girth**.5,L,0),(.08*girth**.5,L*.55,.01),(.08*girth**.5,.05,0)]
    m.bone('aUL','chest',A[0],sym=True); m.bone('aLL','aUL',A[1],sym=True); m.bone('aHL','aLL',A[2],sym=True); m.bone('lUL','hips',Lg[0],sym=True); m.bone('lLL','lUL',Lg[1],sym=True); m.bone('lFL','lLL',Lg[2],sym=True)
    ez={'goat':(.13,HY+.055,-.01),'side':(.16,HY+.045,0),'long':(.06,HY+.14,-.02),'round':(.12,HY+.11,-.01),'none':(.1,HY+.1,0),'tuft':(.10,HY+.13,.0),'small':(.12,HY+.09,0)}[ears]; m.bone('earL','head',ez,sym=True)
    tl=[(0,hy+.0,-.13*girth),(0,hy-.02,-.24*girth),(0,hy+.0,-.36*girth)]; m.bone('tail1','hips',tl[0]); m.bone('tail2','tail1',tl[1]); m.bone('tail3','tail2',tl[2])
    g=m.group('body',.0115,5200,k=.06); g.fur=.8
    g.ell('hips',(0,hy+.05,0),(.155*girth,.15,.145*girth),fur).ell('chest',(0,hy+.24,0),(.125*girth,.13,.115*girth),fur).ell('spine',(0,hy+.08,.045*girth),(.12*girth,.12,.115*girth),belly,k=.04)
    g.ell('head',(0,HY,.01),(.165*headS,.145*headS,.15*headS),fur,k=.05); g.ell('head',(.075,HY-.05,.05),(.08*headS,.065,.08),fur,sym=True,k=.05)
    g.cone('neck',(0,hy+.30,0),(0,HY-.05,.0),.095*girth**.5,.10,fur,k=.05)
    if snout=='long':
        g.cone('head',(0,HY-.025,.10),(0,HY-.050,.235),.075,.030,fur,k=.05); g.ell('head',(.020,HY-.060,.232),(.028,.024,.034),belly,sym=True,k=.02); nz=(0,HY-.038,.274)
        lp=[(0,HY-.082,.262),(.018,HY-.090,.250),(.040,HY-.086,.222),(.058,HY-.078,.185),(.080,HY-.060,.160)]; ph=(0,HY-.050,.272); jaw=((0,HY-.086,.110),(0,HY-.090,.212),.050,.030,.040); wh=(.040,HY-.058,.236)
    elif snout!='beak':
        w=1.22 if snout=='wide' else 1.; g.ell('head',(.032*w,HY-.056,.158),(.042*w,.034,.044),belly,sym=True,k=.022); nz=(0,HY-.022,.200)
        lp=[(0,HY-.078,.196),(.020*w,HY-.090,.192),(.046*w,HY-.087,.180),(.068*w,HY-.072,.166),(.088*w,HY-.050,.155)]; ph=(0,HY-.036,.198); jaw=((0,HY-.101,.116),(.060*w,.026,.060),.030*w); wh=(.050*w,HY-.056,.190)
    else: nz=None
    if ears=='long': g.cone('earL',(.070,HY+.12,-.02),(.135,HY+.41,-.05),.046,.030,fur,sym=True,flat=((0,0,1),.5),k=.02,fur=.16); e=m.group('ein',.006,700); e.cone('earL',(.076,HY+.185,.012),(.132,HY+.395,-.026),.026,.017,'#F6BDB4',sym=True,flat=((0,0,1),.22))
    if ears=='round': g.ell('earL',(.128,HY+.13,-.01),(.06,.06,.024),fur,sym=True,k=.025,fur=.35); e=m.group('ein',.007,300); e.ell('earL',(.128,HY+.132,.012),(.038,.038,.012),'#D99A90',sym=True)
    if ears=='goat': g.cone('earL',(.135,HY+.055,-.01),(.275,HY-.015,.0),.034,.012,fur,sym=True,flat=((0,.6,1),.42),k=.025,fur=.3); e=m.group('ein',.006,300); e.cone('earL',(.150,HY+.046,.012),(.255,HY-.008,.012),.018,.006,'#E3A79C',sym=True,flat=((0,.6,1),.35))
    if ears=='side': g.ell('earL',(.182,HY+.045,.0),(.036,.040,.022),fur,rot=(0,28,0),sym=True,k=.018,fur=.3); e=m.group('ein',.006,300); e.ell('earL',(.190,HY+.045,.018),(.021,.025,.010),'#D99A86',rot=(0,28,0),sym=True)
    if ears=='small': g.ell('earL',(.125,HY+.10,-.01),(.034,.034,.02),fur,sym=True,k=.02,fur=.35)
    if ears=='tuft': g.cone('earL',(.10,HY+.10,.01),(.19,HY+.24,-.03),.045,.006,fur,sym=True,k=.03)
    g.chain(['aUL','aLL','aHL'],A+[(.285*girth**.5,hy+.02,.055)],[.05*armw,.043*armw,.038*armw,.04*armw],fur,sym=True,k=.035); g.ell('aHL',(.285*girth**.5,hy+.02,.058),(.042,.045,.036),fur,sym=True,k=.02,fur=.3)
    g.chain(['lUL','lLL','lFL'],Lg+[(.08*girth**.5,.04,.02)],[.075,.055,.045,.042],fur,sym=True,k=.05); g.ell('lFL',(.085*girth**.5,.032,.05),(.052,.034,.085),dark if snout!='beak' else '#E79A3A',sym=True,k=.03,fur=.15)
    if tail=='puff': g.ell('tail1',(0,hy+.02,-.17*girth),(.065,.065,.06),belly,k=.02,fur=1)
    if tail=='bush': g.chain(['tail1','tail2','tail3'],tl+[(0,hy+.12,-.44)],[.05,.085,.10,.04],fur,k=.05,fur=1)
    if tail=='thin': g.chain(['tail1','tail2','tail3'],tl+[(0,hy+.10,-.46)],[.022,.018,.014,.008],'#D9A090',k=.02,fur=0)
    if tail=='rudder': g.chain(['tail1','tail2','tail3'],tl+[(0,hy-.04,-.50)],[.075,.06,.045,.02],fur,k=.05)
    worn=[]
    def P(v,n,c,f):
        z=v[:,2]; y=v[:,1]; f=np.where((y>HY-.16)&(z>.08),f*.35,f); f=np.where((np.abs(v[:,0])>.17)&(y<hy+.3),f*.6,f)
        if worn: f=f*ss(.002,.016,worn[0](v))
        if snout in('short','wide'): c=mix(c,belly,ss(.112,.066,np.hypot(v[:,0]*(.86 if snout=='short' else .74),(v[:,1]-(HY-.082))*1.12))*(z>.06)*.92)
        if paint: c=paint(v-V(0,HY,0),n,c)
        if cheek and snout!='beak': c=mix(c,cheek,ss(.040,.010,np.hypot(np.abs(v[:,0])-.122,(v[:,1]-(HY-.045))*1.25))*(z>.06)*.42)
        return c,f
    g.paint=P
    if nz: n=m.group('nose',.004,260,gloss=.8); n.ell('head',nz,(.024,.018,.016),nose)
    if snout=='beak':
        b=m.group('beak',.0045,700,gloss=.35,k=.01); b.cone('head',(0,HY-.012,.13),(0,HY-.066,.218),.044,.009,'#E9A23B'); g.ell('head',(.075,HY+.01,.10),(.085,.095,.055),belly,sym=True,k=.03,fur=.35)
        b=m.group('maw',.005,200); b.ell('head',(0,HY-.050,.140),(.032,.030,.034),'#7A2A34'); b=m.group('beaklow',.0045,400,gloss=.3,k=.008); b.cone('jaw',(0,HY-.058,.128),(0,HY-.076,.194),.034,.010,'#D98A2C')
    else:
        # a chin on a hinge, something to see behind it, and a smile drawn where they meet
        j=m.group('chin',.006,800,k=.02); j.fur=.22; t=m.group('maw',.005,420,k=.01,gloss=.25)
        if len(jaw)==3: a,q,tw=jaw; zc=a[2]+q[2]*.62; j.ell('jaw',a,q,belly); t.ell('head',(0,a[1]+.026,a[2]+.002),(q[0]*.94,.026,q[2]*.92),'#6E2230'); t.ell('jaw',(0,a[1]+q[1]*.72,a[2]+.012),(tw,.011,q[2]*.62),'#E77C84')
        else: a,e,r1,r2,_=jaw; zc=e[2]+r2*.7; j.cone('jaw',a,e,r1,r2,belly); t.cone('head',(a[0],a[1]+.022,a[2]),(e[0],e[1]+.020,e[2]-.004),r1*.86,r2*.86,'#6E2230'); t.ell('jaw',(0,e[1]+r2*.80,e[2]-.004),(r2*.62,.010,r2*.9),'#E77C84')
        j.paint=lambda v,n,c,f:(mix(c,'#8E3340',ss(.62,.88,n[:,1])),f*(n[:,1]<.35)*(v[:,2]<zc))
        m.lips(g,lp,col=lip,philtrum=ph)
        if teeth: t=m.group('teeth',.0032,240,k=.0,gloss=.5); t.box('head',(.0088,HY-.101,lp[0][2]-.004),(.0080,.0135,.005),'#FFFDF4',rd=.004,sym=True)
        if whisk: m.whiskers('head',*wh,.135,whisk)
    if spines:
        q=m.group('spines',.0095,5200,k=.004); rng=np.random.default_rng(3); ga=np.pi*(3-5**.5); 
        for cen,rad,bn,N in (((0,HY+.0,-.03),(.16,.155,.155),'head',95),((0,hy+.14,-.03),(.155,.20,.14),'chest',110)):
            for i in range(N):
                y=1-2*(i+.5)/N; rr=np.sqrt(1-y*y); a=ga*i; d=V(np.cos(a)*rr,y,np.sin(a)*rr)
                if d[2]>(-.05 if bn=='chest' else .22): continue
                p=V(*cen)+d*V(*rad)*.9; q.cone(bn,p,p+d*.10+V(0,-.012,-.045),.021,.004,dark if i%3 else '#8A6A4C')
        q.paint=lambda v,n,c,f:(mix(c,'#E9D3A8',ss(.55,.9,noise3(v,30,2))*.5),f)
    if cloth:
        t=m.group('cloth',.0085,4600,k=.05); t.ell('chest',(0,hy+.235,0),(.137*girth,.138,.127*girth),c1); t.ell('spine',(0,hy+.085,.047*girth),(.134*girth,.134,.131*girth),c1); t.ell('hips',(0,hy+.07,0),(.168*girth,.135,.158*girth),c1)
        if cloth=='dress': t.cone('hips',(0,hy+.10,0),(0,hy-.09,0),.145*girth,.19*girth,c1,k=.04); t.box('hips',(0,hy-.30,0),(.4,.10,.4),c1,cut=True,k=.02)
        else: t.box('hips',(0,hy-.14,0),(.4,.09,.4),c1,cut=True,k=.01)
        t.ell('chest',(0,hy+.40,.02),(.10,.075,.10),c1,cut=True,k=.02)
        for q,b in ((A,'aUL'),): t.cone('aUL',q[0],q[1],.066*armw,.062*armw,c1 if cloth!='waistcoat' else c1,sym=True,k=.03) if cloth in('dress','coat') else None
        P0,C0=list(t.parts),list(t.cuts)
        def shape(P):   # the garment before anything is cut out of it
            d=np.full(P.shape[:-1],1e3,F)
            for q in P0: d=smin(d,q.dist(P),q.k)
            for q in C0: d=-smin(-d,q.dist(P),q.k)
            return d
        worn.append(shape); lo,hi=(-.25*girth,hy-.14,-.02),(.25*girth,hy+.36,.24*girth)
        t.paint=lambda v,n,c,f:(c*(.93+.09*noise3(v,60))[:,None],f)
        if cloth in('dress','apron'):   # a pinny, tied on over the top
            ap=m.group('pinny',.0075,2600,k=.01); bw,by=.108*girth,hy+(.275 if cloth=='dress' else .27)
            def pin(P):
                x,y,z=np.abs(P[...,0]),P[...,1],P[...,2]; w=bw*np.clip(1.02-(y-hy)*1.15,.55,1.25); return np.maximum.reduce([shape(P)-.0075,x-w,y-by,(hy-.072 if cloth=='dress' else hy-.045)-y,.02-z])
            ap.fn('spine',pin,lo,hi,c2); st=m.group('strings',.006,900,k=.004)
            a=np.radians(np.arange(-180,181,15)); D=np.stack([np.sin(a),a*0,np.cos(a)],1); O=np.array([0,hy+.10,.02]); R=np.arange(.02,.30,.002)   # out from the middle until the cloth ends
            q=np.array([O+d*R[np.argmax(shape((O+d*R[:,None]).astype(F))>.002)] for d in D]); [st.cone('spine',q[i],q[i+1],.0075,.0075,c2) for i in range(len(q)-1)]; b=q[0]   # and a bow behind
            for sx in(1,-1): st.ell('spine',(sx*.030,b[1]+.012,b[2]-.008),(.030,.018,.008),c2,rot=(0,0,sx*24)); st.cone('spine',(sx*.004,b[1],b[2]-.004),(sx*.026,b[1]-.075,b[2]-.012),.006,.010,c2)
            for sx in(1,-1): [st.cone('chest',a_,b_,.0085,.0085,c2) for a_,b_ in zip(*(lambda L:(L[:-1],L[1:]))(m.slide(t,[(sx*(.072+.012*i),by-.012+.020*i,.13-.012*i*i) for i in range(5)],-.002)))]
            if cloth=='dress': pk=m.group('pocket',.005,500,k=.006); w=m.slide(t,[(.0,hy+.035,.2)],-.012)[0]; pk.ell('spine',w,(.044,.036,.009),c1); pk.box('spine',w+V(0,.040,0),(.06,.018,.03),c1,cut=True,k=.002)
        if cloth in('waistcoat','coat'):   # an opening, a shirt under it, and buttons that are really there
            sh=m.group('shirt',.0085,1400,k=.01); sh.fn('chest',lambda P:np.maximum.reduce([shape(P)+.009,np.abs(P[...,0])-.10,(hy+.13)-P[...,1],.02-P[...,2]]),(-.13,hy+.10,-.02),(.13,hy+.36,.2*girth),c2)
            t.cone('chest',(0,hy+.40,.135*girth),(0,hy+.185,.165*girth),.085,.006,c1,cut=True,k=.008,flat=((0,0,1),1.6))
            bt=m.group('buttons',.0036,700,gloss=.75,k=0); pl=m.slide(t,[(0,hy+.165-.022*i,.2) for i in range(10)],-.0005); [bt.cone('spine' if i>1 else 'chest',pl[i],pl[i+1],.0028,.0028,V(*hexc(c1))*.55) for i in range(9)]
            for y in(.142,.080,.018): bt.ell('spine' if y<.12 else 'chest',m.slide(t,[(.020,hy+y,.2)],-.001)[0],(.0105,.0105,.007),'#F2C860')
            if cloth=='coat':   # lapels
                lp_=m.group('lapel',.006,700,k=.012); L=m.slide(t,[(.082,hy+.285,.10),(.052,hy+.245,.14),(.016,hy+.188,.16)],-.002); [lp_.cone('chest',L[i],L[i+1],(.022,.021,.008)[i],(.021,.008,.006)[i],V(*hexc(c1))*.86,sym=True,flat=((0,.25,1),.34)) for i in range(2)]
    if hat=='chef': h=m.group('hat',.009,1100,k=.05); h.cone('head',(0,HY+.11,-.01),(0,HY+.21,-.02),.105,.10,'#FFFDF4',flat=None); [h.ell('head',(.085*np.cos(a),HY+.265,-.02+.085*np.sin(a)),(.075,.06,.075),'#FFFDF4') for a in np.arange(5)*1.2566]
    if hat=='straw': h=m.group('hat',.009,1300,k=.02); h.ell('head',(0,HY+.125,-.01),(.25,.018,.25),'#E6C06A'); h.ell('head',(0,HY+.15,-.01),(.125,.10,.125),'#E6C06A'); h.tor('head',(0,HY+.145,-.01),.122,.014,c1); h.paint=lambda v,n,c,f:(c*(.86+.2*(np.sin(np.hypot(v[:,0],v[:,2]+.01)*230)>0))[:,None],f)
    if hat=='cap': h=m.group('hat',.009,900,k=.03); h.ell('head',(0,HY+.125,-.015),(.14,.065,.14),c1); h.ell('head',(0,HY+.10,.125),(.095,.012,.07),c2)
    if hat=='mortar': h=m.group('hat',.008,900,k=.004); h.ell('head',(0,HY+.10,-.01),(.13,.075,.13),c1); h.box('head',(0,HY+.175,-.01),(.17,.010,.17),c1,rd=.006,rot=(0,45,0)); h.cone('head',(0,HY+.186,-.01),(.17,HY+.180,.03),.007,.006,'#F0C860'); h.cone('head',(.17,HY+.18,.03),(.175,HY+.08,.035),.007,.018,'#F0C860')
    if hat=='bonnet': h=m.group('hat',.009,900,k=.02); h.ell('head',(0,HY+.04,-.05),(.182,.16,.15),c1); h.tor('head',(0,HY+.03,.035),.168,.022,c2,rot=(78,0,0)); h.ell('head',(0,HY-.06,.14),(.15,.15,.12),c1,cut=True,k=.02)
    if hat=='flower':
        h=m.group('hat',.006,500,k=.004); [h.ell('head',(.13+.028*np.cos(t),HY+.12+.028*np.sin(t),.055),(.02,.02,.012),c2) for t in np.arange(5)*1.2566]; h.ell('head',(.13,HY+.12,.064),(.014,.014,.012),'#F7B733')
    if specs:
        h=m.group('specs',.0042,1100,gloss=.7,k=.004)
        for sx in (1,-1): h.tor('head',(sx*.077,HY+.012,.196),.054,.0058,'#D9A84A',rot=(90,sx*20,0)); h.cone('head',(sx*.128,HY+.020,.176),(sx*.185,HY+.040,.02),.005,.005,'#D9A84A')
        h.cone('head',(-.026,HY+.018,.214),(.026,HY+.018,.214),.005,.005,'#D9A84A')
    if extra: extra(m,g,HY,hy)
    ex=.068 if snout!='beak' else .072
    m.eye('head',(ex*headS,HY+.012,.122*headS if snout!='beak' else .128),eyeR,iris=eye,yaw=.34,lid=lid or fur,tilt=0)
    m.meta.update(kind='biped',height=HY+.2,furLen=furLen,furTint=1.15,furRoot=.66); m.bake(OUT)

def badger():
    def p(v,n,c):
        x,y,z=v.T; j=(noise3(v,26)-.5)*.02; h=(y>-.14); st=h*ss(.040,.055,np.abs(x)+j-(z-.05)*.05)*ss(.125,.105,np.abs(x)+j)*(z>-.13); return mix(mix(c,'#FFF8EC',h*ss(.02,.06,z)*(1-st)*.95),'#2F2A33',st)
    folk('badger',fur='#6E6A72',belly='#F7EFE2',dark='#2F2A33',snout='long',ears='small',cloth='dress',c1='#C9545E',c2='#FFF6E6',hat='chef',paint=p,girth=1.22,eye='#4A2A18',furLen=.035,lid='#3A343D')
def rabbit(): folk('rabbit',teeth=True,whisk='#FFFDF4',fur='#C89B6C',belly='#FFF3E0',dark='#A87B50',ears='long',cloth='waistcoat',c1='#5B8C4A',c2='#FFF1D4',hat=None,tail='puff',eye='#4A2A18')
def hare(): folk('hare',teeth=True,whisk='#FFFFFF',fur='#B9B2C6',belly='#FFFFFF',dark='#8F88A0',ears='long',cloth='waistcoat',c1='#D94A3A',c2='#FFD45E',tail='puff',eye='#3A6FB0',girth=.85,legs=.34,headS=1.05)
def hedgehog(): folk('hedgehog',fur='#E2B98E',belly='#FFE9CF',dark='#6B4A34',snout='long',ears='round',cloth='dress',c1='#6FA8C9',c2='#FFFFFF',spines=True,furLen=0,eye='#3A2418',girth=.95,legs=.17,eyeR=.046)
def otter(): folk('otter',fur='#8A5A3C',belly='#F2DDBE',dark='#5F3C28',snout='wide',ears='side',whisk='#FFFDF4',cloth='coat',c1='#2F5D7C',c2='#F4E7C8',hat='cap',tail='rudder',eye='#3A2418',girth=1.05)
def mouse(): folk('mouse',teeth=True,whisk='#6A4A3A',fur='#D8B48A',belly='#FFF3E6',dark='#E0A79A',ears='round',snout='long',cloth='coat',c1='#8E6BB0',c2='#FFEFC2',tail='thin',nose='#D97A86',eye='#2E1D18',legs=.16,headS=1.18,eyeR=.046)
def mole(): folk('mole',specs=True,whisk='#D8CDE0',lip='#1E1620',fur='#5A5264',belly='#A89BAE',dark='#F0A9A0',snout='long',ears='none',cloth='apron',c1='#C98A3A',c2='#8FAF5A',hat='straw',nose='#F08E98',eyeR=.034,eye='#3A2A3A',girth=1.2,armw=1.3,legs=.15)
def squirrel(): folk('squirrel',teeth=True,fur='#B5552F',belly='#FFF0DA',dark='#7E3A22',ears='tuft',cloth='dress',c1='#F0B23A',c2='#FFFFFF',tail='bush',hat='flower',eye='#3F6B3A',furLen=.04)
def owl():
    def p(v,n,c):
        x,y,z=v.T; b=ss(.4,.8,np.sin(y*60+np.abs(x)*20))*(y<-.18)*(z>0)*.5; return mix(c,'#6B4A34',b)
    folk('owl',fur='#A98463',belly='#F7E8CE',dark='#7A5A40',ears='tuft',snout='beak',cloth='coat',c1='#3E3A66',c2='#EFE3C2',hat='mortar',specs=True,eye='#E9A21E',eyeR=.054,girth=1.25,paint=p,furLen=.035,armw=1.15)
def goat():
    def extra(m,g,HY,hy):   # horns he is vain about, a beard he is vainer about
        h=m.group('horns',.0055,1500,gloss=.25,k=.006); H='#B79A72'; P=[(.062,HY+.125,.02),(.092,HY+.215,-.015),(.118,HY+.270,-.085),(.140,HY+.255,-.160),(.158,HY+.200,-.195)]; h.chain(['head'],P,[.034,.030,.024,.016,.005],H,sym=True)
        h.paint=lambda v,n,c,f:((c*(.80+.24*np.abs(np.sin((v[:,2]*.8-v[:,1])*95)))[:,None]),f)
        b=m.group('beard',.006,700,k=.02); b.fur=.9; b.cone('jaw',(0,HY-.115,.165),(0,HY-.205,.185),.034,.008,'#FFFFFF')
        t=m.group('tuftet',.007,500,k=.02); t.fur=.9; t.ell('head',(0,HY+.150,.050),(.05,.030,.045),'#FFFFFF')
    folk('goat',fur='#EDE6DA',belly='#FBF4EA',dark='#4A3E3A',ears='goat',snout='long',cloth='coat',c1='#7A4B8C',c2='#F2D48A',hat=None,tail='stub',eye='#C9962E',eyeR=.046,legs=.28,furLen=.045,extra=extra)

def duckling():
    m=Model('duckling',.5); Y='#FFD652'; m.bone('root',None,(0,0,0)); m.bone('hips','root',(0,.10,0)); m.bone('spine','hips',(0,.12,.01)); m.bone('chest','spine',(0,.14,.03)); m.bone('neck','chest',(0,.18,.05)); m.bone('head','neck',(0,.21,.06)); m.bone('jaw','head',(0,.227,.105))
    m.bone('lUL','hips',(.035,.07,0),sym=True); m.bone('lLL','lUL',(.035,.045,0),sym=True); m.bone('lFL','lLL',(.035,.015,0),sym=True); m.bone('aUL','chest',(.075,.15,.01),sym=True); m.bone('aLL','aUL',(.09,.12,-.02),sym=True); m.bone('aHL','aLL',(.09,.10,-.05),sym=True)
    g=m.group('b',.006,2200,k=.04); g.fur=1; g.ell('hips',(0,.115,-.01),(.082,.072,.10),Y).cone('hips',(0,.13,-.09),(0,.165,-.13),.03,.01,Y).ell('head',(0,.245,.065),(.068,.064,.064),Y).ell('aLL',(.082,.12,-.02),(.018,.042,.06),'#F5BE3A',sym=True)
    b=m.group('beak',.004,300,gloss=.3,k=.01); b.ell('head',(0,.236,.135),(.027,.0085,.034),'#F08A2E'); b=m.group('beaklow',.0035,260,gloss=.3,k=.004); b.ell('jaw',(0,.2235,.130),(.022,.0055,.029),'#D9701E'); b.ell('head',(0,.2295,.120),(.018,.005,.020),'#8E3340'); b=m.group('feet',.004,300,gloss=.3,k=.01); b.cone('lUL',(.035,.06,0),(.035,.015,0),.009,.009,'#F08A2E',sym=True); b.ell('lFL',(.036,.008,.018),(.026,.007,.032),'#F08A2E',sym=True)
    g.paint=lambda v,n,c,f:(mix(c,'#FF9E5A',ss(.020,.004,np.hypot(np.abs(v[:,0])-.050,v[:,1]-.232))*(v[:,2]>.06)*.5),f*(1-.72*(v[:,1]>.20)*ss(.070,.095,v[:,2]))*np.where(v[:,1]>.2,.62,1.)); m.eye('head',(.036,.262,.110),.0215,iris='#2A1A14',yaw=.5,lid=Y); m.meta.update(kind='biped',height=.32,furLen=.026,furTint=1.1,furRoot=.74); m.bake(OUT)

def goblin():
    m=Model('goblin'); SK='#8FA98A'; SD='#6E8A72'; m.bone('root',None,(0,0,0)); m.bone('hips','root',(0,.24,0)); m.bone('spine','hips',(0,.32,0)); m.bone('chest','spine',(0,.44,.0)); m.bone('neck','chest',(0,.53,.03)); m.bone('head','neck',(0,.58,.06)); m.bone('jaw','head',(0,.62,.12)); m.bone('earL','head',(.17,.74,.03),sym=True)
    A=[(.13,.49,0),(.23,.36,.0),(.29,.22,.04)]; Lg=[(.07,.22,0),(.085,.13,.02),(.085,.045,0)]; m.bone('aUL','chest',A[0],sym=True); m.bone('aLL','aUL',A[1],sym=True); m.bone('aHL','aLL',A[2],sym=True); m.bone('lUL','hips',Lg[0],sym=True); m.bone('lLL','lUL',Lg[1],sym=True); m.bone('lFL','lLL',Lg[2],sym=True)
    g=m.group('body',.0095,6000,k=.045); g.ell('hips',(0,.28,0),(.13,.11,.12),SK).ell('chest',(0,.42,0),(.125,.13,.10),SK).cone('neck',(0,.50,.02),(0,.62,.06),.06,.06,SK)
    g.ell('head',(0,.735,.07),(.19,.145,.155),SK); g.ell('head',(.10,.68,.11),(.08,.06,.08),SK,sym=True); g.cone('head',(0,.70,.20),(0,.655,.345),.045,.034,SK,k=.03); g.ell('head',(0,.655,.35),(.042,.036,.036),'#A9B08A',k=.03)
    g.cone('earL',(.16,.75,.04),(.43,.84,-.05),.062,.008,SK,sym=True,flat=((.3,.0,1),.32),k=.03); g.cone('head',(.05,.81,.17),(.13,.835,.15),.026,.014,SD,sym=True,k=.025)
    g.chain(['aUL','aLL','aHL'],A+[(.30,.16,.055)],[.042,.036,.034,.04],SK,sym=True,k=.03)
    for i in range(3): g.cone('aHL',(.285+.022*(i-1),.155,.06),(.285+.03*(i-1),.105,.07),.016,.013,SK,sym=True,k=.012)
    g.chain(['lUL','lLL','lFL'],Lg+[(.085,.035,.03)],[.06,.045,.04,.04],SK,sym=True,k=.04); g.ell('lFL',(.09,.03,.06),(.05,.03,.09),SD,sym=True,k=.03)
    def p(v,n,c,f): x,y,z=v.T; fr=ss(.66,.75,noise3(v,55,2)); c=mix(c,SD,fr*.6*(y>.55)); c=mix(c,'#C98F86',ss(.22,.40,np.abs(x))*(y>.6)*.8); c=mix(c,'#C9837A',ss(.30,.36,z)*.5); return c,f
    g.paint=p
    t=m.group('coat',.0085,2600,k=.035); C='#6B3F63'; t.ell('chest',(0,.425,0),(.142,.135,.118),C).ell('hips',(0,.31,0),(.15,.10,.135),C); t.box('hips',(0,.17,0),(.3,.045,.3),C,cut=True); t.ell('neck',(0,.58,.05),(.09,.07,.10),C,cut=True,k=.02); t.cone('aUL',A[0],A[1],.056,.056,C,sym=True); t.cone('hips',(.05,.27,-.11),(.08,.10,-.17),.06,.02,C,sym=True,flat=((0,0,1),.3))
    t.paint=lambda v,n,c,f:(mix(mix(c,'#E9D7A0',(v[:,2]>0)*ss(.03,.02,np.abs(v[:,0])-np.clip(v[:,1]-.42,0,1)*.5)),'#F0C24A',(v[:,2]>0)*ss(.014,.009,np.hypot(np.abs(v[:,0])-.052,v[:,1]%.06-.03))*(v[:,1]<.46)),f)
    h=m.group('hat',.008,1300,k=.012,gloss=.2); h.cone('head',(0,.86,.03),(.02,1.03,.01),.105,.118,'#2F3550'); h.ell('head',(0,.865,.03),(.185,.016,.18),'#2F3550'); h.tor('head',(0,.885,.03),.108,.016,'#E0B040'); h.box('head',(.05,.95,.145),(.05,.035,.006),'#FFF6DC',rd=.004,rot=(0,0,8)); h.ell('head',(.02,1.15,.01),(.2,.075,.2),'#2F3550',cut=True,k=.01)
    s=m.group('specs',.0045,1000,gloss=.7,k=.003); [s.tor('head',(sx*.076,.742,.232),.058,.0065,'#E0B040',rot=(90,sx*16,0)) for sx in(1,-1)]; s.cone('head',(-.02,.748,.244),(.02,.748,.244),.006,.006,'#E0B040')
    j=m.group('jaw',.006,400,k=.02); j.ell('jaw',(0,.625,.165),(.085,.028,.065),SK); j.cone('jaw',(.045,.64,.205),(.05,.672,.215),.011,.004,'#FFF6DC',sym=True,k=.002); j.paint=lambda v,n,c,f:(mix(c,'#6E3038',ss(.6,.9,n[:,1])*(v[:,1]<.652)),f)
    m.eye('head',(.076,.742,.172),.050,iris='#E2B92E',slit=0,yaw=.24,lid=SD,white='#FFF6D8'); m.meta.update(kind='biped',height=1.05,furLen=0); m.bake(OUT)

def troll():
    m=Model('troll',3.); R='#7E8FA0'; RD='#5F6F82'; M='#7E9A3E'
    m.bone('root',None,(0,0,0)); m.bone('hips','root',(0,.95,0)); m.bone('spine','hips',(0,1.3,0)); m.bone('chest','spine',(0,1.8,.05)); m.bone('neck','chest',(0,2.15,.25)); m.bone('head','neck',(0,2.25,.40)); m.bone('jaw','head',(0,2.2,.62)); m.bone('earL','head',(.42,2.5,.35),sym=True)
    A=[(.72,2.0,.05),(1.05,1.35,.08),(1.15,.72,.22)]; Lg=[(.36,.85,0),(.42,.48,.05),(.42,.16,0)]; m.bone('aUL','chest',A[0],sym=True); m.bone('aLL','aUL',A[1],sym=True); m.bone('aHL','aLL',A[2],sym=True); m.bone('lUL','hips',Lg[0],sym=True); m.bone('lLL','lUL',Lg[1],sym=True); m.bone('lFL','lLL',Lg[2],sym=True); m.soft=.12
    g=m.group('body',.034,8500,k=.2); g.ell('hips',(0,1.0,0),(.62,.48,.55),R).ell('spine',(0,1.35,.1),(.70,.58,.62),R).ell('chest',(0,1.88,0),(.78,.50,.55),R)
    g.ell('head',(0,2.45,.45),(.46,.38,.42),R,k=.12); g.ell('head',(0,2.28,.62),(.36,.22,.26),R,k=.1); g.ell('head',(0,2.42,.90),(.17,.15,.17),'#A28E96',k=.07); g.cone('head',(-.24,2.62,.76),(.24,2.62,.76),.09,.09,RD,k=.08); g.cone('earL',(.42,2.48,.36),(.70,2.58,.25),.12,.05,R,sym=True,flat=((.3,0,1),.45),k=.06)
    g.chain(['aUL','aLL','aHL'],A+[(1.15,.52,.28)],[.30,.25,.24,.26],R,sym=True,k=.15); [g.cone('aHL',(1.12+.13*(i-1),.48,.36),(1.12+.15*(i-1),.26,.42),.095,.075,R,sym=True,k=.05) for i in range(3)]; g.cone('aHL',(.98,.58,.38),(.90,.44,.50),.085,.07,R,sym=True,k=.05)
    g.chain(['lUL','lLL','lFL'],Lg+[(.42,.15,.12)],[.34,.27,.25,.22],R,sym=True,k=.15); g.ell('lFL',(.44,.13,.22),(.28,.15,.38),RD,sym=True,k=.08)
    def p(v,n,c,f):
        x,y,z=v.T; cr=ss(.56,.62,noise3(v,3.2))*.45; c=mix(c,RD,cr); c=mix(c,'#A9B8C4',ss(.6,.8,noise3(v,7,3))*.45); up=ss(.25,.7,n[:,1]+(noise3(v,4,8)-.5)*.9); ms=up*(y>.6)*((y<2.15)|(z<.2))*(1-ss(.8,1.0,z)); c=mix(c,M,ms); c=mix(c,'#5F7C2C',ms*ss(.5,.8,noise3(v,12,1))*.6); belly=ss(.55,.75,z)*(y<1.9)*(y>.85); c=mix(c,'#B9BFB4',belly*.55); return c,np.clip(ms*1.2-.1,0,1)
    g.paint=p; g.fur=.0
    j=m.group('jaw',.022,900,k=.06); j.ell('jaw',(0,2.165,.70),(.33,.11,.24),R); j.cone('jaw',(.19,2.22,.86),(.215,2.40,.90),.052,.018,'#FFF3D6',sym=True,k=.01); j.paint=lambda v,n,c,f:(mix(c,'#6E3038',ss(.65,.9,n[:,1])*(v[:,1]<2.29)),f)
    h=m.group('hat',.02,2600,k=.05); h.ell('head',(0,2.80,.38),(.40,.30,.38),'#D9534A'); h.box('head',(0,2.45,.4),(1,.25,1),'#D9534A',cut=True,k=.02); h.tor('head',(0,2.74,.40),.375,.075,'#FFF1D6',sc=(1.05,1,1)); h.ell('head',(.0,3.15,.32),(.13,.13,.13),'#FFF1D6')
    h.paint=lambda v,n,c,f:((mix(c,'#F6C454',ss(.2,.5,np.sin(np.arctan2(v[:,0],v[:,2]-.38)*8)*np.sin(v[:,1]*28))*(v[:,1]>2.83)*(v[:,1]<3.04))*(.88+.16*np.sin(np.arctan2(v[:,0],v[:,2]-.38)*60))[:,None]),f)
    fl=m.group('fl',.014,900,k=.01)
    for x,y,z in ((.55,2.35,-.05),(-.62,2.30,.1),(-.45,2.38,-.2),(.72,2.22,.2)):
        for q in range(5): t=q*1.2566; fl.ell('chest',(x+.055*np.cos(t),y,z+.055*np.sin(t)),(.036,.018,.036),'#FFFFFF')
        fl.ell('chest',(x,y+.012,z),(.028,.022,.028),'#F7B733')
    m.eye('head',(.185,2.53,.775),.085,iris='#6FA04A',yaw=.22,lid=RD,tilt=-.12); m.meta.update(kind='biped',height=3.2,furLen=.13,furTint=1.25,furRoot=.6); m.bake(OUT)

QUEEN=dict(hair='#D8C6EC',tip='#A98FD0',gown=('#3B2F66','#6D4FA0','#C98FC0','#FFE9A8'),wing=('#E9D3B4','#B98AA8','#5B3A66','#F7D58A','#4A2F63','#F6B24A','#FFF3C9','#8E6A80'),iris='#8A62C8',crown=True,ruff='#FBF1E6')
def moth(name,hair,tip,gown,wing,iris,crown,ruff,extra=None):
    """The moth-folk: lamplighters, every one of them."""
    m=Model(name,1.6); W=ruff; m.bone('root',None,(0,0,0)); m.bone('hips','root',(0,.85,0)); m.bone('spine','hips',(0,1.0,0)); m.bone('chest','spine',(0,1.25,0)); m.bone('neck','chest',(0,1.46,.02)); m.bone('head','neck',(0,1.56,.04)); m.bone('jaw','head',(0,1.6,.14)); m.bone('antL','head',(.06,1.84,.08),sym=True); m.bone('wingL','chest',(.08,1.40,-.10),sym=True)
    A=[(.14,1.36,0),(.24,1.13,.04),(.20,.93,.17)]; m.bone('aUL','chest',A[0],sym=True); m.bone('aLL','aUL',A[1],sym=True); m.bone('aHL','aLL',A[2],sym=True); m.bone('cape1','hips',(0,.85,0)); m.bone('cape2','cape1',(0,.5,0)); m.bone('lUL','hips',(.06,.8,0),sym=True); m.bone('lLL','lUL',(.06,.4,0),sym=True); m.bone('lFL','lLL',(.06,.06,0),sym=True)
    g=m.group('body',.0115,6000,k=.06); SK='#F6E0D2'; g.ell('head',(0,1.73,.05),(.150,.155,.145),SK,fur=0); g.ell('head',(0,1.645,.095),(.098,.075,.085),SK,k=.06,fur=0); g.ell('head',(.062,1.665,.115),(.055,.045,.05),SK,sym=True,k=.05,fur=0); g.ell('head',(0,1.655,.185),(.016,.012,.012),'#E9C9B8',k=.02,fur=0); g.cone('neck',(0,1.45,.0),(0,1.6,.04),.055,.05,W,fur=.3)
    g.ell('chest',(0,1.40,-.01),(.19,.12,.16),W,fur=1.); g.ell('chest',(0,1.33,.05),(.15,.12,.13),W,fur=1.); g.chain(['aUL','aLL','aHL'],A+[(.185,.89,.20)],[.045,.034,.025,.024],W,sym=True,k=.03,fur=.12); g.ell('aHL',(.182,.885,.215),(.024,.03,.024),W,sym=True,k=.02,fur=0)
    g.paint=lambda v,n,c,f:(mix(c,'#EE9FAE',ss(.05,.0,np.hypot(np.abs(v[:,0])-.092,(v[:,1]-1.652)*1.3))*(v[:,2]>.09)*.62),np.where((v[:,2]>.10)&(v[:,1]>1.56),0.,f))
    # silver-lilac hair, parted and swept back, with two long locks
    H=hair; h=m.group('hair',.009,5200,k=.035); h.ell('head',(0,1.775,-.015),(.172,.150,.150),H,fur=.30); h.ell('head',(0,1.70,-.06),(.165,.17,.12),H,fur=.35)
    for sx in(1,-1):
        h.chain(['head','head','head','head'],[(sx*.01,1.905,.09),(sx*.095,1.865,.135),(sx*.158,1.765,.105),(sx*.168,1.66,.06)],[.026,.042,.044,.036],H,k=.03,fur=.18); h.chain(['head','head','neck','chest'],[(sx*.165,1.67,.05),(sx*.182,1.57,.055),(sx*.150,1.47,.115),(sx*.125,1.36,.165)],[.040,.040,.036,.016],H,k=.03,fur=.22)
    h.chain(['head','neck','chest','chest'],[(0,1.66,-.14),(0,1.50,-.17),(0,1.32,-.19),(0,1.12,-.19)],[.10,.085,.07,.03],H,k=.04,fur=.35)
    h.paint=lambda v,n,c,f:(mix(mix(c,tip,ss(1.75,1.35,v[:,1])*.75),'#FFF6FA',ss(.55,.85,np.sin(v[:,0]*62+v[:,1]*14)*.5+.5)*.35),f)
    d=m.group('gown',.014,4200,k=.05,wsoft=.09); D=gown[0]
    d.cone('chest',(0,1.30,0),(0,1.02,0),.125,.105,D); d.cone('hips',(0,1.04,0),(0,.62,-.01),.11,.20,D); d.cone('cape1',(0,.66,-.01),(0,.34,-.03),.19,.28,D); d.cone('cape2',(0,.38,-.03),(0,.10,-.06),.27,.36,D); d.box('cape2',(0,-.28,0),(1,.30,1),D,cut=True,k=.02)
    for i in range(12): a=i/12*6.283; d.cone('cape2',(np.sin(a)*.20,.60,np.cos(a)*.20-.02),(np.sin(a)*.40,.03,np.cos(a)*.40-.06),.03,.05,D,k=.06)
    def dp(v,n,c,f):
        y=v[:,1]; c=mix(c,gown[1],ss(.9,.3,y)*.7); c=mix(c,gown[2],ss(.30,.02,y)*.55); st=ss(.80,.84,noise3(v,34,3))*ss(1.1,.3,y); c=mix(c,gown[3],st); return mix(c,'#F0C860',ss(.02,.012,np.abs(y-1.03))),f
    d.paint=dp
    if crown: cr=m.group('crown',.006,1500,gloss=.8,glow=.15,k=.012); cr.tor('head',(0,1.845,.03),.112,.010,'#F5CC62',rot=(-12,0,0))
    for i in range(7 if crown else 0): a=(i-3)*.42; cr.cone('head',(np.sin(a)*.112,1.845+.0,.03+np.cos(a)*.112-.0),(np.sin(a)*.128,1.93+.05*np.cos(a*1.5),.03+np.cos(a)*.13),.012,.004,'#F5CC62')
    gl=m.group('gem',.006,500,glow=2.5 if False else 1.); (gl.ell('head',(0,1.965,.155),(.021,.030,.021),'#FFE7A0') if crown else 0); gl.ell('chest',(0,1.37,.185),(.024,.032,.016),'#FFE7A0')
    # feathered antennae
    for sx,b in((1,'antL'),(-1,'antR')):
        vs=[];fs=[];cs=[]; N=16
        for i in range(N+1):
            t=i/N; p=V(sx*(.05+.34*t),1.84+.40*t-.24*t*t*t,.09+.10*t-.02); w=.075*np.sin(np.pi*min(1,t*.95+.05))**.7*(1 if i%2 else .55)
            up=V(-sx*.35,.9,-.1); up/=np.linalg.norm(up); dn=V(sx*.6,-.75,.1); dn/=np.linalg.norm(dn); k=len(vs); vs+=[p+up*w,p,p+dn*w]; cs+=[hexc('#F6DDB2'),hexc('#A8743F'),hexc('#F6DDB2')]
            if i: fs+=[[k-3,k,k-2],[k-2,k,k+1],[k-2,k+1,k-1],[k-1,k+1,k+2]]
        m.sheet(vs,fs,cs,[{b:1}]*len(vs))
    # folded moth wings worn as a cloak, with lantern-eye markings that glow
    for sx,b in((1,'wingL'),(-1,'wingR')):
        nu,nv=34,26; vs=[];cs=[];fs=[];gw=[]
        for i in range(nu+1):
            u=i/nu
            for j in range(nv+1):
                s=j/nv; ln=1.50-.38*abs(s-.35)**1.5*1.6-.05*np.cos(s*26)*(u>.9)
                a=np.radians(-14+118*s); rad=.10+(.20+.36*u**.8); y=1.44-ln*u*(.93-.10*s)+.05*np.sin(s*3.1); vs.append(V(sx*np.sin(a)*rad*(.35+.75*u**.5),y,-np.cos(a)*rad*(.75+.35*u)-.02+.015*np.sin(s*22)*u))
                q=np.hypot((s-.42)*1.25,(u-.66)*1.5); q2=np.hypot((s-.74)*1.4,(u-.42)*1.6); c=hexc(wing[0])*(1-u*.55)+hexc(wing[1])*u*.55; band=ss(.02,.0,abs(u-.86-.02*np.sin(s*20))-.014); c=c*(1-band)+hexc(wing[2])*band; edge=ss(.93,.99,u); c=c*(1-edge)+hexc(wing[3])*edge; g0=.0+edge*.5
                for r,qq in((.155,q),(.09,q2)):
                    k=ss(r,r-.012,qq); c=c*(1-k)+hexc(wing[4])*k; k=ss(r*.78,r*.78-.012,qq); c=c*(1-k)+hexc(wing[5])*k; g0=max(g0,k*.9); k=ss(r*.42,r*.42-.012,qq); c=c*(1-k)+hexc(wing[6])*k; g0=max(g0,k*1.0)
                vein=max(0,1-abs((s*7)%1-.5)*14)*.25; c=c*(1-vein)+hexc(wing[7])*vein; vs[-1]=vs[-1].astype(F); cs.append(c); gw.append(g0)
        for i in range(nu):
            for j in range(nv): a=i*(nv+1)+j; fs+=[[a,a+nv+1,a+1],[a+1,a+nv+1,a+nv+2]]
        m.sheet(vs,fs,cs,[{b:1}]*len(vs),glow=np.array(gw,F)*.9)
    if extra: extra(m)
    m.meta['mouth']='drawn'; m.gape(g,(0,1.616,.19),.034,.032)
    m.eye('head',(.064,1.712,.142),.052,iris=iris,lash=1.5,yaw=.30,lid='#E9C3C6',tilt=.0,white='#FFFDF8',glow=.12); m.meta.update(kind='biped',height=2.0,furLen=.085,furTint=1.05,furRoot=.78); m.bake(OUT)
def queen(): moth('queen',**QUEEN)

def dragon():
    m=Model('dragon',6.); R='#A63A2C'; RD='#5E1F24'; G='#E8B45A'; m.soft=.35
    m.bone('root',None,(0,0,0)); m.bone('hips','root',(0,2.5,-2.4)); m.bone('spine','hips',(0,2.6,-.8)); m.bone('chest','spine',(0,2.7,1.0))
    nk=[(0,3.1,2.0),(0,3.9,2.9),(0,4.7,3.4),(0,5.3,3.9)]; hd=(0,5.6,4.5); p='chest'
    for i,n in enumerate(nk): m.bone(f'neck{i+1}',p,n); p=f'neck{i+1}'
    m.bone('head',p,hd); m.bone('jaw','head',(0,5.35,4.9)); m.bone('earL','head',(.62,5.95,4.35),sym=True)
    tl=[(0,2.4,-3.6),(0,2.0,-5.0),(0,1.5,-6.5),(0,1.1,-8.0),(0,.9,-9.4)]; p='hips'
    for i,n in enumerate(tl): m.bone(f'tail{i+1}',p,n); p=f'tail{i+1}'
    fF=[(1.0,2.4,1.2),(1.35,1.4,.9),(1.3,.35,1.2)]; hF=[(1.05,2.3,-2.3),(1.45,1.4,-1.7),(1.35,.35,-2.6)]
    for n,L,pr in(('f',fF,'chest'),('h',hF,'hips')): m.bone(n+'UL',pr,L[0],sym=True); m.bone(n+'LL',n+'UL',L[1],sym=True); m.bone(n+'PL',n+'LL',L[2],sym=True)
    w1,w2,w3=(1.0,3.6,.7),(3.6,5.0,.2),(7.2,4.9,.1); m.bone('wing1L','chest',w1,sym=True); m.bone('wing2L','wing1L',w2,sym=True); m.bone('wing3L','wing2L',w3,sym=True)
    g=m.group('body',.065,15000,k=.5); g.ell('hips',(0,2.45,-2.2),(1.35,1.25,1.6),R).ell('spine',(0,2.5,-.6),(1.45,1.35,1.8),R).ell('chest',(0,2.65,1.0),(1.4,1.4,1.5),R)
    g.chain(['neck1','neck2','neck3','neck4'],nk+[(0,5.55,4.3)],[.98,.78,.66,.60,.58],R)
    g.ell('head',(0,5.78,4.55),(.78,.62,.80),R,k=.25); g.cone('head',(0,5.62,5.0),(0,5.45,6.15),.55,.36,R,k=.3); g.ell('head',(.2,5.62,6.32),(.16,.15,.17),RD,sym=True,k=.14); g.cone('head',(.30,6.12,5.05),(.60,6.12,4.45),.17,.14,RD,sym=True,k=.12); g.ell('head',(.45,5.45,4.6),(.42,.36,.5),R,sym=True,k=.2)
    g.cone('earL',(.6,5.95,4.35),(1.35,6.2,3.7),.26,.05,R,sym=True,flat=((.4,.2,1),.35),k=.12)
    g.chain([f'tail{i}' for i in range(1,6)],tl+[(0,1.0,-10.6)],[1.0,.72,.52,.36,.25,.12],R,k=.35); g.cone('tail5',(0,1.0,-10.2),(0,1.15,-11.6),.42,.03,RD,flat=((0,1,0),.25),k=.1)
    for n,L in(('f',fF),('h',hF)):
        g.chain([n+'UL',n+'LL',n+'PL'],L+[(L[2][0],.28,L[2][2]+.3)],[.72,.46,.36,.34],R,sym=True,k=.35)
        for i in range(3): g.cone(n+'PL',(L[2][0]+.22*(i-1),.25,L[2][2]+.4),(L[2][0]+.30*(i-1),.17,L[2][2]+.95),.19,.12,R,sym=True,k=.1)
    g.chain(['wing1L','wing2L','wing3L'],[w1,w2,w3,(11.2,3.4,-.6)],[.36,.24,.16,.05],R,sym=True,k=.2)
    def p(v,n,c,f):
        x,y,z=v.T; sc=noise3(v,1.6); cell=np.abs(np.sin(z*5.2+np.abs(x)*2.2))*np.abs(np.sin(y*5.2+np.abs(x)*3)); c=mix(c,RD,ss(.55,.9,cell)*.28); c=mix(c,RD,ss(.2,.9,n[:,1])*ss(.4,.8,sc)*.55); fr=np.maximum(ss(.35,.75,-n[:,1])*(z<1.9)*(np.abs(x)<1.0)*(y>1.0),ss(.45,.8,n[:,2]*.6-n[:,1]*.6)*(z>1.4)*(z<4.2)*(np.abs(x)<.6)); fr=np.maximum(fr,ss(.4,.8,-n[:,1])*(z>4.2)*(np.abs(x)<.5)); st=.85+.15*np.sin((y*(z>1.5)*1.4-z)*7); c=mix(c,G,np.clip(fr,0,1)); c=c*(1-fr*(1-st)*.9)[:,None]; c=mix(c,'#E9A060',ss(5.5,6.3,z)*.35); return c,f
    g.paint=p
    j=m.group('jaw',.05,1300,k=.2); j.cone('jaw',(0,5.25,4.75),(0,5.12,6.05),.40,.25,R); j.paint=lambda v,n,c,f:(mix(mix(c,G,ss(.2,.7,-n[:,1])),'#7A2A33',ss(.6,.9,n[:,1])),f)
    for i in range(5): j.cone('jaw',(.20-.0*i,5.27,5.1+i*.24),(.21,5.46,5.12+i*.24),.045,.008,'#FFF2D8',sym=True,k=.01)
    k=m.group('horn',.045,3600,gloss=.25,k=.06); H='#E9D9B8'
    k.chain(['head'],[(.42,6.2,4.35),(.70,6.75,3.75),(.92,7.05,3.0),(.95,7.45,2.4)],[.21,.17,.12,.03],H,sym=True); k.cone('head',(.62,5.62,4.2),(1.05,5.55,3.6),.13,.02,H,sym=True)
    for i in range(3): k.cone('head',(.0,6.32-.08*i,4.3+.30*i),(0,6.72-.16*i,4.05+.30*i),.12-.02*i,.02,H)
    sp=[('neck4',(0,5.95,3.6)),('neck3',(0,5.3,2.85)),('neck2',(0,4.5,2.1)),('neck1',(0,3.95,1.35)),('chest',(0,4.05,.4)),('spine',(0,3.9,-.6)),('spine',(0,3.75,-1.5)),('hips',(0,3.65,-2.4)),('hips',(0,3.25,-3.4)),('tail1',(0,2.75,-4.5)),('tail2',(0,2.2,-5.8)),('tail3',(0,1.75,-7.1)),('tail4',(0,1.4,-8.4))]
    for i,(b,q) in enumerate(sp): s=.55-abs(i-5)*.035; k.cone(b,(q[0],q[1]-.15,q[2]),(q[0],q[1]+s*.95,q[2]-s*.75),.20,.02,'#7A2A2A',flat=((1,0,0),.45))
    k.paint=lambda v,n,c,f:(c*(.82+.2*np.sin(np.linalg.norm(v-V(0,6.2,4.4),axis=1)*22))[:,None],f)
    for L in(fF,hF):
        for i in range(3): b='fPL' if L is fF else 'hPL'; k.cone(b,(L[2][0]+.30*(i-1),.17,L[2][2]+.95),(L[2][0]+.33*(i-1),.05,L[2][2]+1.25),.10,.015,'#F1E3C2',sym=True,k=.01)
    # she reads by candlelight: candles melted onto her horns and brow
    cn=m.group('wax',.022,1600,k=.03); fl=m.group('flame',.016,700,glow=1.)
    cand=[(.66,6.88,3.80,.30),(.90,7.16,3.05,.22),(.34,6.52,4.45,.26)]
    for x,y,z,h in cand:
        for sx in(1,-1): cn.cone('head',(sx*x,y,z),(sx*x,y+h,z),.085,.07,'#FFF3D9'); cn.ell('head',(sx*x,y-.02,z),(.14,.06,.14),'#FFF3D9'); fl.cone('head',(sx*x,y+h+.09,z),(sx*x,y+h+.24,z),.048,.008,'#FFC45A')
    m.meta['flames']=[[sx*x,y+h+.15,z] for x,y,z,h in cand for sx in(1,-1)]
    s=m.group('specs',.02,1200,gloss=.8,k=.01); [s.tor('head',(sx*.36,5.98,5.50),.27,.028,'#F0C452',rot=(78,sx*24,0)) for sx in(1,-1)]; s.cone('head',(-.12,5.99,5.62),(.12,5.99,5.62),.028,.028,'#F0C452'); [s.cone('head',(sx*.60,6.0,5.40),(sx*.74,5.98,4.6),.022,.022,'#F0C452') for sx in(1,-1)]
    # wings: arm line down to finger tips, membrane sagging between
    for sx,S_ in((1,'L'),(-1,'R')):
        tips=[V(11.2,3.4,-.6),V(10.2,2.6,-3.6),V(7.6,2.2,-5.4),V(4.6,2.0,-5.4),V(1.1,2.9,-3.6)]; roots=[V(*w3),V(*w3),V(*w3),V(*w2),V(*w1)]; bn=['wing3','wing3','wing3','wing2','wing1']; nu,nv=14,40; vs=[];cs=[];fs=[];ws=[]
        for j in range(nv+1):
            t=j/nv*4; a=min(3,int(t)); f_=t-a; tip=tips[a]*(1-f_)+tips[a+1]*f_; rt=roots[a]*(1-f_)+roots[a+1]*f_; scal=1-.17*np.sin(np.pi*f_)
            for i in range(nu+1):
                u=i/nu; q=rt+(tip-rt)*u*(1-(1-scal)*u); q=q+V(0,.32*np.sin(np.pi*u)*np.sin(np.pi*f_),0); vs.append(q*V(sx,1,1)); rib=ss(.07,.02,min(f_,1-f_)); vn=ss(.75,1.,np.sin(u*20+f_*9))*.12; c=hexc('#D9683C')*(1-u*.5)+hexc('#7E2733')*u*.5; c=c*(1-rib)+hexc(RD)*rib; cs.append(c*(1-vn))
                d={}
                for b,w in((bn[a],1-f_),(bn[a+1],f_)): d[b+S_]=d.get(b+S_,0)+w
                x=q[0]
                if x<1.6: d={'chest':ss(1.6,.8,x)+1e-3,**{k_:v_*ss(.7,1.6,x)+1e-3 for k_,v_ in d.items()}}
                ws.append(d)
        for j in range(nv):
            for i in range(nu): a=j*(nu+1)+i; fs+=[[a,a+1,a+nu+1],[a+1,a+nu+2,a+nu+1]]
        m.sheet(vs,fs,cs,ws)
        rb=m.group('ribs'+S_,.05,1400,k=.05); [rb.cone(bn[i]+S_,roots[i]*V(sx,1,1),tips[i]*V(sx,1,1),.13,.035,RD) for i in(1,2,3)]
    m.eye('head',(.50,5.93,5.02),.235,iris='#F2B632',slit=1,yaw=.42,lid='#8A2F28',tilt=-.02,lash=.6,glow=.35); m.meta.update(kind='dragon',height=7.5,furLen=0); m.bake(OUT)

if __name__=='__main__':
    import sys
    from concurrent.futures import ProcessPoolExecutor
    names=sys.argv[1:] or ['dragon','troll','queen','goblin','badger','rabbit','hare','hedgehog','otter','mouse','mole','squirrel','owl','goat','duckling']
    with ProcessPoolExecutor(4) as ex:
        for f in [ex.submit(globals()[n]) for n in names]: f.result()
