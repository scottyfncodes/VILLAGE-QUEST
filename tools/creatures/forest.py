"""The Whispering Forest: a herd of deer, a coyote with a napkin, a skunk who wants to be left alone,
the Lamplighter, and the one who has been putting out the lamps."""
from sdf import *
from heroes import quad_rig
from folk import folk, moth
OUT=os.path.join(os.path.dirname(__file__),'../../public/models')

def deer(name,S=1.,coat='#B5794C',back='#8E5633',cream='#F6E6CC',antlers=False,spots=False,headS=1.,legR=1.,eyeR=.062,flower=None,furLen=.032):
    m=Model(name,S); K='#3A2824'
    legF=[(.105,.70,.23),(.112,.42,.225),(.112,.13,.24)]; legH=[(.115,.72,-.27),(.125,.46,-.25),(.12,.15,-.33)]
    tail=[(0,.86,-.45),(0,.84,-.54)]
    quad_rig(m,.76,-.25,.77,.20,(0,.92,.33),(0,1.20,.45),(0,1.10,.56),legF,legH,tail,(.095,1.34,.39))
    g=m.group('body',.0145,7600,k=.10); g.fur=.45
    def paint(v,n,c,f):
        x,y,z=v.T; ax=np.abs(x); j=(noise3(v,18)-.5)*.05
        bk=ss(.80,.94,y+j)*(z<.24)*(z>-.5); c=mix(c,back,bk*.55); mn=ss(.05,.015,ax)*ss(.86,.98,y)*(z<.45); c=mix(c,back,mn*.7)
        belly=ss(.68,.61,y+j)*(ax<.13)*(y>.5); throat=ss(.02,.07,(z-.22)-ax*1.1+j)*ss(1.10,1.02,y)*ss(.72,.80,y); chin=ss(1.165,1.13,y+j*.5)*(z>.48)
        ring=ss(.10,.075,np.hypot((ax-.098)*1.1,(y-1.262*1.)*1.0))*(z>.42); muz=ss(.62,.66,z)*(y>1.05); rump=ss(.13,.08,np.hypot(ax*.9,(y-.80)*.8))*(z<-.40)
        c=mix(c,cream,np.clip(np.maximum.reduce([belly,throat*.95,chin,ring*.75,rump]),0,1)); c=mix(c,cream,ss(.60,.63,z)*ss(.665,.64,z)*(y>1.05)*.9)
        sock=ss(.30,.20,y+j); c=mix(c,back,sock*.6); hoof=ss(.075,.06,y); c=mix(c,K,hoof)
        if spots:
            sp=np.zeros(len(v))
            for sx in(1,-1):
                for i in range(9):
                    for q in range(3): cx,cy,cz=(sx*(.10+.035*q),.93-.075*q,.20-.075*i+.03*(q%2)); sp=np.maximum(sp,ss(.026,.017,np.sqrt((x-cx)**2*.5+(y-cy)**2+(z-cz)**2)))
            c=mix(c,'#FFF8E8',sp)
        c=mix(c,'#EFC3B4',(y>1.30)*ss(.13,.17,ax)*ss(.1,.6,n[:,2])*.8)
        f=f*(1-.8*ss(.46,.55,z)*(y>1.0)); f=np.where(y<.34,f*.35,f); f=np.where((y>1.29)&(ax>.10),.2,f); f=np.where(throat>.4,.8,f); f=np.where(rump>.4,.9,f); return c,f*(1-hoof)
    g.paint=paint; h=headS
    g.ell('hips',(0,.775,-.24),(.155,.175,.20),coat).ell('spine',(0,.765,0),(.142,.155,.26),coat).ell('chest',(0,.78,.19),(.148,.185,.175),coat)
    g.cone('neck',(0,.86,.26),(0,1.17,.42),.118,.082,coat,k=.10)
    g.ell('head',(0,1.25,.45),(.132*h,.122*h,.140*h),coat,k=.06); g.ell('head',(.07,1.205,.47),(.07*h,.065*h,.08*h),coat,sym=True,k=.05)
    g.cone('head',(0,1.20,.52),(0,1.150,.665),.078*h,.047,coat,k=.05)
    g.cone('earL',(.095*h,1.325,.40),(.285*h,1.40,.36),.058,.010,coat,sym=True,flat=((.15,.1,1),.40),k=.03); g.ell('earL',(.185*h,1.366,.385),(.075,.045,.022),coat,rot=(0,0,20),sym=True,k=.03)
    g.chain(['fUL','fLL','fPL'],legF+[(.112,.05,.262)],[.078*legR,.047*legR,.034*legR,.036],coat,sym=True,k=.06)
    g.ell('hUL',(.105,.68,-.25),(.082,.155,.135),coat,sym=True,k=.08); g.chain(['hUL','hLL','hPL'],legH+[(.12,.05,-.31)],[.085*legR,.052*legR,.035*legR,.036],coat,sym=True,k=.06)
    g.cone('fPL',(.112,.055,.262),(.112,.03,.285),.040,.043,K,sym=True,k=.015,fur=0); g.cone('hPL',(.12,.055,-.31),(.12,.03,-.288),.040,.043,K,sym=True,k=.015,fur=0)
    g.cone('tail1',(0,.87,-.42),(0,.80,-.56),.048,.028,cream,k=.04,fur=1)
    m.jaw((0,1.128,.52),(0,1.108,.652),.046,.033,cream); m.lips(g,[(0,1.120,.708),(.020,1.110,.692),(.044,1.110,.640),(.064,1.126,.580),(.086,1.154,.545)],r=.0055,philtrum=(0,1.144,.714))
    n=m.group('nose',.004,300,gloss=.8); n.ell('head',(0,1.165,.703),(.034,.024,.018),'#2C1D1E')
    if antlers:
        a=m.group('antler',.010,3600,k=.018); A='#CDB48C'
        M=[(.055,1.35,.42),(.13,1.50,.36),(.245,1.66,.30),(.275,1.85,.33),(.225,2.03,.42)]; a.chain(['head'],M,[.030,.027,.025,.021,.007],A,sym=True)
        for p,q,r in((M[1],(.10,1.60,.53),.020),(M[2],(.40,1.72,.21),.020),((.40,1.72,.21),(.46,1.87,.21),.014),(M[3],(.40,1.98,.30),.018),((.262,1.77,.315),(.19,1.90,.27),.014)): a.cone('head',p,q,r,.006,A,sym=True)
        a.paint=lambda v,n,c,f:(mix(mix(c,'#8A6B48',ss(1.60,1.38,v[:,1])*.7),'#7E9A4A',ss(.25,.7,n[:,1]+(noise3(v,16,5)-.5)*1.2)*(v[:,1]<1.78)*.85),f)
        # a wren has nested up there; it would be rude to move
        nst=m.group('nest',.0075,1500,k=.012); nst.tor('head',(-.245,1.70,.30),.070,.027,'#8A6A42'); nst.ell('head',(-.245,1.675,.30),(.078,.030,.078),'#7A5A36'); nst.paint=lambda v,n,c,f:(c*(.72+.5*np.abs(np.sin(np.arctan2(v[:,0]+.245,v[:,2]-.30)*9+v[:,1]*140)))[:,None],f)
        eg=m.group('eggs',.004,420,gloss=.4,k=.0); [eg.ell('head',(-.245+dx,1.712,.30+dz),(.023,.029,.023),'#A9DCE0') for dx,dz in((.024,.012),(-.022,.018),(.0,-.026))]
        ch=m.group('ruff',.012,1700,k=.05); ch.fur=1; ch.cone('neck',(0,1.03,.42),(0,.80,.42),.085,.055,cream)
    if flower:
        fl=m.group('fl',.006,1500,k=.004,glow=.22)
        for i,(x,y,z) in enumerate(((.115,1.372,.455),(.045,1.396,.50),(-.03,1.392,.505))):
            for q in range(5): t=q*1.2566; fl.ell('head',(x+.030*np.cos(t),y+.030*np.sin(t),z+.012),(.023,.023,.012),flower[i%len(flower)])
            fl.ell('head',(x,y,z+.020),(.015,.015,.013),'#F7C23A')
    m.eye('head',(.084*h,1.260,.524*(1+(h-1)*.06)),eyeR,iris='#6E3F22',white='#A88468',lash=1.3,tilt=-.06,yaw=.62,lid=coat); m.meta.update(kind='quad',height=1.42,furLen=furLen,furTint=1.15,furRoot=.72); m.bake(OUT)
def alder(): deer('alder',1.12,coat='#A5714A',back='#6E452E',antlers=True)
def doe(): deer('doe',1.,coat='#C08A5C',back='#94603C',flower=('#FFFFFF','#CFE0FF'))
def fawn(): deer('fawn',.55,coat='#C98C58',back='#A5663C',spots=True,headS=1.30,legR=1.25,eyeR=.078,furLen=.045)

def coyote():
    """All elbows and good manners. The fork is behind his ear, where a clerk would keep a pencil."""
    m=Model('coyote',1.3); O='#A58C72'; D='#5E4D46'; W='#EFE2CB'; R='#B0683C'
    legF=[(.090,.56,.21),(.095,.32,.195),(.097,.09,.21)]; legH=[(.095,.56,-.24),(.11,.34,-.21),(.105,.10,-.30)]
    tail=[(0,.58,-.36),(0,.54,-.52),(0,.46,-.68),(0,.38,-.82),(0,.34,-.94)]
    quad_rig(m,.58,-.22,.59,.18,(0,.68,.29),(0,.86,.40),(0,.815,.51),legF,legH,tail,(.085,1.03,.37))
    g=m.group('body',.0125,8600,k=.075); g.fur=.75
    def paint(v,n,c,f):
        x,y,z=v.T; ax=np.abs(x); j=(noise3(v,20)-.5)*.06; gr=noise3(v,34,3)
        sad=ss(.62,.72,y+j)*(z<.30)*(ax<.2)*(z>-.95); c=mix(c,D,np.clip(sad*(.45+.6*gr),0,.9))
        chest=ss(.02,.08,(z-.20)-ax*1.3+j)*ss(.86,.76,y)*ss(.36,.44,y); belly=ss(.50,.455,y+j)*(ax<.08)*(y>.38); hd=(y>.78)&(z>.30)
        cheek=hd*ss(.0,.05,(.885-y)+(ax-.075)*.7+j*.6+(z-.52)*.30); c=mix(c,W,np.clip(np.maximum.reduce([chest,belly,cheek]),0,1))
        c=mix(c,R,hd*ss(.52,.62,z)*ss(.86,.885,y)*.75); c=mix(c,R,(y>.99)*(ax>.05)*.55); c=mix(c,R,(y<.40)*(ax>.04)*(z>-.5)*.55); c=mix(c,D,ss(-.78,-.90,z)*.95)
        brow=hd*ss(.030,.012,np.hypot((ax-.070)*.8,(y-.985)*1.5))*(z>.42); c=mix(c,W,brow*.8)
        f=np.where((y>.99)&(ax>.05),.2,f); f=f*(1-.85*ss(.42,.52,z)*(y>.7)); f=f*(1-.95*ss(.12,.075,np.hypot(ax-.075,y-.945))*(z>.38)); f=np.where((y<.42)&(z>-.42)&(ax>.04),f*.30,f); f=np.where(z<-.38,1.,f); return c,f
    g.paint=paint
    g.ell('hips',(0,.575,-.21),(.105,.125,.155),O).ell('spine',(0,.575,0),(.088,.105,.21),O).ell('chest',(0,.585,.18),(.105,.155,.155),O)
    g.cone('neck',(0,.65,.25),(0,.84,.38),.110,.092,O)
    g.ell('head',(0,.925,.405),(.132,.120,.130),O,k=.05); g.ell('head',(.085,.880,.40),(.075,.065,.07),O,sym=True,k=.05); g.cone('head',(.115,.865,.38),(.180,.815,.33),.045,.006,O,sym=True,k=.04)
    g.cone('head',(0,.900,.46),(0,.868,.715),.070,.027,O,k=.05)
    g.cone('earL',(.080,1.005,.375),(.145,1.265,.345),.068,.010,O,sym=True,flat=((.18,0,1),.38),k=.03)
    g.chain(['fUL','fLL','fPL'],legF+[(.097,.045,.235)],[.060,.040,.033,.040],O,sym=True,k=.045); g.ell('fPL',(.097,.036,.245),(.044,.036,.062),O,sym=True,k=.03)
    g.ell('hUL',(.090,.50,-.225),(.056,.125,.105),O,sym=True,k=.05); g.chain(['hUL','hLL','hPL'],legH+[(.105,.045,-.265)],[.060,.042,.033,.040],O,sym=True,k=.045); g.ell('hPL',(.105,.036,-.255),(.042,.036,.062),O,sym=True,k=.03)
    g.chain([f'tail{i}' for i in range(1,6)],tail+[(0,.34,-1.04)],[.045,.075,.095,.095,.070,.012],O,k=.06)
    e=m.group('earin',.007,500,k=.02); e.cone('earL',(.087,1.025,.408),(.143,1.215,.372),.036,.006,'#D9A98E',sym=True,flat=((.18,0,1),.22))
    j=m.group('jaw',.0065,500,k=.02); j.cone('jaw',(0,.850,.47),(0,.838,.665),.044,.019,W); j.cone('jaw',(.018,.848,.655),(.020,.872,.660),.006,.002,'#FFFDF2',sym=True,k=.002); j.paint=lambda v,n,c,f:(mix(c,'#8E3B3F',ss(.6,.9,n[:,1])*(v[:,1]<.862)),f)
    m.lips(g,[(0,.846,.728),(.018,.838,.695),(.036,.840,.620),(.056,.853,.540),(.084,.878,.480)],philtrum=(0,.868,.738))
    n=m.group('nose',.004,400,gloss=.9); n.ell('head',(0,.885,.742),(.025,.020,.020),'#241A1C')
    s=m.group('napkin',.0065,4200,k=.022); N='#FBF7EE'
    s.tor('neck',(0,.715,.315),.128,.028,N,rot=(-34,0,0),sc=(1.04,1.2,1.12)); s.cone('chest',(0,.690,.430),(0,.425,.415),.125,.040,N,flat=((0,.16,1),.20)); s.ell('neck',(.0,.795,.205),(.055,.028,.028),N); s.cone('neck',(.03,.800,.195),(.115,.835,.140),.022,.028,N,sym=True,flat=((0,0,1),.4))
    s.paint=lambda v,n,c,f:(mix(c,'#3E6DA6',np.maximum(ss(.030,.022,.128-(.69-v[:,1])*.30-np.abs(v[:,0]))*ss(.055,.047,.128-(.69-v[:,1])*.30-np.abs(v[:,0])),0*v[:,0])*(v[:,2]>.36)*(v[:,1]<.70)*.95),f)
    k=m.group('fork',.0045,900,gloss=.9,k=.003); S='#D9DDE6'
    k.cone('head',(.150,.985,.16),(.168,1.045,.42),.008,.008,S); k.cone('head',(.168,1.045,.42),(.174,1.056,.475),.011,.020,S,flat=((0,1,0),.4)); [k.cone('head',(.174+dx,1.056,.475),(.178+dx,1.070,.565),.0055,.0036,S) for dx in(-.018,-.006,.006,.018)]
    for sx in(1,-1):
        for a in(.09,-.01,-.10): p0=V(sx*.035,.878+a*.1,.68); p1=V(sx*.17,.88+a*.5,.63); up=V(0,.0022,0); m.sheet([p0-up,p0+up,p1],[[0,1,2]],[[.2,.16,.15]]*3,[{'head':1}]*3)
    m.eye('head',(.072,.950,.498),.056,iris='#E8B62A',slit=.7,tilt=.16,yaw=.42,lid='#8A6E58',glow=.25); m.meta.update(kind='quad',height=1.18,furLen=.062,furTint=1.2,furRoot=.6); m.bake(OUT)

def skunk():
    """Mortimer. Cardigan buttoned wrong on purpose, so that people have something to mention other than the smell."""
    B='#2E2A38'; W='#F8F4EC'
    def p(v,n,c):
        x,y,z=v.T; j=(noise3(v,24)-.5)*.02; st=ss(.032,.022,np.abs(x)+j-ss(.08,-.12,z)*.03)*(y>.005); return mix(c,W,st)
    def extra(m,g,HY,hy):
        t=m.group('plume',.0145,5200,k=.09); t.fur=1.
        T=[(0,hy+.02,-.13),(0,hy+.03,-.29),(0,hy+.20,-.41),(0,hy+.44,-.44),(0,hy+.66,-.36),(0,hy+.76,-.22)]
        t.chain(['tail1','tail2','tail3'],T,[.055,.095,.135,.150,.120,.035],B); t.ell('tail3',(0,hy+.74,-.20),(.075,.06,.075),B)
        def tp(v,n,c,f): x,y,z=v.T; j=(noise3(v,16)-.5)*.03; return mix(c,W,np.maximum(ss(.075,.045,np.abs(x)+j)*(n[:,2]<.35),ss(hy+.66,hy+.74,y+j))),f
        t.paint=tp
        b=m.group('brows',.006,900,k=.012); b.fur=.6; b.cone('head',(.038,HY+.082,.170),(.135,HY+.112,.120),.022,.012,W,sym=True)
        w=m.group('whisk',.007,900,k=.03); w.fur=.8; w.cone('head',(.150,HY-.045,.075),(.215,HY-.120,.055),.040,.008,W,sym=True)
        t=m.group('cardi',.0085,2600,k=.05); C='#7A8A40'; t.ell('spine',(0,hy+.085,.050),(.150,.142,.150),C).ell('chest',(0,hy+.23,.01),(.152,.13,.140),C); t.ell('chest',(0,hy+.37,.05),(.085,.10,.13),C,cut=True,k=.02); t.box('hips',(0,hy-.14,0),(.4,.10,.4),C,cut=True,k=.01)
        def kn(v,n,c,f):
            x,y,z=v.T; c=c*(.86+.18*np.abs(np.sin(y*150+3*np.sin(x*60))))[:,None]; pl=(z>.05)*ss(.026,.018,np.abs(x-.01)); c=mix(c,'#5E6B30',pl); bt=(z>.05)*ss(.015,.010,np.hypot(x-.012*np.sign(np.sin(y*48))-.008,(y-hy)%.062-.03)); return mix(c,'#F2C24E',bt),f
        t.paint=kn
        bw=m.group('bow',.006,700,k=.008); bw.cone('chest',(0,hy+.325,.150),(.062,hy+.335,.150),.010,.032,'#B8433A',sym=True,flat=((0,0,1),.5)); bw.ell('chest',(0,hy+.325,.156),(.016,.016,.014),'#D9564A')
        q=m.group('collar',.008,900,k=.02); q.tor('chest',(0,hy+.345,.012),.098,.024,'#C98A3A',sc=(1,1,1)); q.paint=lambda v,n,c,f:(c*(.85+.18*np.sin(np.arctan2(v[:,0],v[:,2])*44))[:,None],f)
    folk('skunk',lip='#17131E',whisk='#F4EEF8',cheek='#B87A9A',fur=B,belly='#9A92AA',dark='#1E1A26',ears='small',snout='wide',cloth='coat',c1='#6E7A3E',c2='#E9D9B4',tail='stub',nose='#E08A92',eye='#8FB23C',girth=1.12,legs=.18,paint=p,furLen=.036,headS=1.16,eyeR=.052,lid='#6A6282',extra=extra)

def vesper():
    def extra(m):
        s=m.group('satchel',.009,1500,k=.012); L='#8A5A34'; s.box('hips',(-.235,.80,.02),(.045,.085,.095),L,rd=.02); s.box('hips',(-.250,.84,.02),(.045,.045,.102),'#A6713F',rd=.018); s.ell('hips',(-.297,.815,.02),(.008,.014,.014),'#F0C860')
        s.chain(['hips','chest','chest'],[(-.215,.86,.05),(-.06,1.17,.135),(.105,1.40,.125)],[.013,.013,.013],L)
    moth('vesper',hair='#F1ECE4',tip='#B9C6C0',gown=('#1F4A4A','#3B7A66','#D9A24A','#FFF0B8'),wing=('#E6F0CF','#8FBF9A','#3C6A58','#F3E2A0','#2F5A4E','#F2C45A','#FFFBE0','#6FA088'),iris='#4FA07A',crown=False,ruff='#FBF6E6',extra=extra)

def hush():
    """The last of the dark: very old, very big, and extremely sorry."""
    m=Model('hush',5.); N='#1B2050'; U='#2D2F78'; m.soft=.25
    m.bone('root',None,(0,0,0)); m.bone('hips','root',(0,1.35,0)); m.bone('spine','hips',(0,2.1,0)); m.bone('chest','spine',(0,3.1,.05)); m.bone('neck','chest',(0,4.0,.2)); m.bone('head','neck',(0,4.45,.35)); m.bone('jaw','head',(0,4.15,1.35)); m.bone('earL','head',(1.0,5.85,.15),sym=True)
    A=[(1.45,3.35,.35),(2.05,2.20,.75),(1.75,1.35,1.75)]; Lg=[(.95,.95,.55),(1.15,.60,1.35),(1.15,.35,1.95)]
    m.bone('aUL','chest',A[0],sym=True); m.bone('aLL','aUL',A[1],sym=True); m.bone('aHL','aLL',A[2],sym=True); m.bone('lUL','hips',Lg[0],sym=True); m.bone('lLL','lUL',Lg[1],sym=True); m.bone('lFL','lLL',Lg[2],sym=True); m.bone('tail1','hips',(0,.8,-1.7)); m.bone('tail2','tail1',(.5,.55,-2.9)); m.bone('tail3','tail2',(1.6,.45,-3.8))
    g=m.group('body',.055,11000,k=.5); g.fur=1.
    g.ell('hips',(0,1.55,0),(2.05,1.55,1.85),N).ell('spine',(0,2.5,-.02),(1.80,1.5,1.62),N).ell('chest',(0,3.45,.05),(1.45,1.1,1.28),N)
    g.ell('head',(0,5.0,.45),(1.55,1.22,1.32),U,k=.35); g.ell('head',(.75,4.62,.70),(.72,.55,.68),U,sym=True,k=.35); g.ell('head',(0,4.52,1.42),(.55,.38,.42),U,k=.3)
    g.chain(['earL'],[(.95,5.85,.20),(1.85,6.35,-.05),(2.55,5.55,-.15),(2.75,4.35,-.05),(2.60,3.45,.10)],[.36,.46,.52,.50,.12],U,sym=True,flat=((.35,0,1),.42),k=.3)
    g.chain(['aUL','aLL','aHL'],A+[(1.62,1.18,2.05)],[.55,.42,.33,.36],N,sym=True,k=.35); [g.cone('aHL',(1.60+.20*(i-1),1.18,2.10),(1.52+.24*(i-1),1.0,2.45),.15,.10,U,sym=True,k=.1,fur=.4) for i in range(3)]
    g.chain(['lUL','lLL','lFL'],Lg+[(1.15,.34,2.2)],[.75,.55,.42,.40],N,sym=True,k=.4); g.ell('lFL',(1.16,.42,2.25),(.44,.44,.36),U,sym=True,k=.2)
    g.chain(['tail1','tail2','tail3'],[(0,.95,-1.4),(.45,.62,-2.8),(1.6,.5,-3.75),(3.0,.6,-3.9)],[.75,.68,.55,.12],N,k=.4)
    def p(v,n,c,f):
        x,y,z=v.T; a=noise3(v,.75,2)*.6+noise3(v,1.7,5)*.4; c=mix(c,'#4B3A92',ss(.45,.75,a)*.75); c=mix(c,'#1E5078',ss(.55,.8,noise3(v,.9,9))*.6); c=mix(c,'#0F1232',ss(1.4,.1,y)*.55)
        be=ss(.95,.45,np.hypot(x*.62,(y-2.2)*.55))*(z>.6); c=mix(c,'#5A62B4',be*.45); c=mix(c,'#6F78C8',(y>4)*ss(.9,1.5,z)*.5); c=mix(c,'#8A86D8',(y>3.4)*(np.abs(x)>1.5)*ss(.2,.9,n[:,2])*.35); return c,f*(1-.7*(y>4.1)*ss(.95,1.35,z))
    g.paint=p
    st=m.group('stars',.022,5200,glow=1.,k=0); rng=np.random.default_rng(11); parts=[q for q in g.parts]; cnt=0; seen=[]
    while cnt<150:
        q=parts[rng.integers(len(parts))]; lo,hi=q.aabb(); P=(lo+(hi-lo)*rng.random(3)).astype(F); 
        for _ in range(6): n_,d=g.normal(P[None]); P=(P-n_[0]*(d[0]-.16)).astype(F)
        n_,d=g.normal(P[None])
        if abs(d[0]-.16)>.03 or P[1]<.5 or (P[1]>4.1 and P[2]>1.0) or any(np.linalg.norm(P-s)<.32 for s in seen): continue
        r=.020+.032*rng.random()**3; ds=[abs(k.dist(P[None])[0]) for k in parts]; b=parts[int(np.argmin(ds))].bone; st.ell(b,P,r,'#FFF6DA' if cnt%4 else '#BFD6FF',k=0); seen.append(P); cnt+=1
    # no nose. This turns out to matter a great deal to somebody
    m.tr=.05; m.meta['mouth']='drawn'; m.gape(g,(0,4.42,1.9),.27,.25,lip='#080A1C',r=.034,inside='#0B0D22',tongue='#7A6AC0')
    # the snuffer: a little brass bell on a very long pole
    s=m.group('snuffer',.028,1700,gloss=.8,k=.02); B='#C79A4A'; s.cone('aHR',(-1.62,.30,2.25),(-1.62,5.6,2.75),.055,.045,'#6E4A34'); s.cone('aHR',(-1.62,5.55,2.75),(-1.62,5.75,2.95),.05,.05,B); s.cone('aHR',(-1.62,5.72,2.95),(-1.62,5.22,3.15),.09,.32,B); s.ell('aHR',(-1.62,5.10,3.2),(.30,.16,.30),B,cut=True,k=.01); s.ell('aHR',(-1.62,5.80,2.92),(.09,.09,.09),B)
    m.eye('head',(.62,4.98,1.42),.44,iris='#C9DBFF',white='#141A44',lash=.4,tilt=-.12,yaw=.34,lid='#2A2C70',glow=.75); m.meta.update(kind='biped',height=6.4,furLen=.34,furTint=1.25,furRoot=.62); m.bake(OUT)

# Three neighbours who do not speak to one another.
def conker(): folk('conker',teeth=True,fur='#A8472A',belly='#FFEFD8',dark='#6E3020',ears='tuft',cloth='coat',c1='#2F6B52',c2='#F2C24A',tail='bush',hat='cap',eye='#4A6B2A',furLen=.042,legs=.20)
def tuffet(): folk('tuffet',teeth=True,whisk='#8A6E5A',fur='#EADCC6',belly='#FFFFFF',dark='#C9A98C',ears='long',cloth='dress',c1='#8C5A9C',c2='#FFF1D4',hat=None,tail='puff',eye='#5A3A6A',girth=1.22,legs=.18,furLen=.036)
def nod():
    def p(v,n,c):
        x,y,z=v.T; b=ss(.4,.8,np.sin(y*60+np.abs(x)*20))*(y<-.18)*(z>0)*.5; return mix(c,'#8A8494',b)
    folk('nod',fur='#D9D4DC',belly='#FFFFFF',dark='#A39CB0',ears='tuft',snout='beak',cloth='coat',c1='#6A4A3A',c2='#E8C878',hat=None,specs=True,eye='#D98A2E',eyeR=.056,girth=1.32,paint=p,furLen=.04,armw=1.15)

if __name__=='__main__':
    import sys
    from concurrent.futures import ProcessPoolExecutor
    names=sys.argv[1:] or ['alder','doe','fawn','coyote','skunk','vesper','hush','conker','tuffet','nod']
    with ProcessPoolExecutor(4) as ex:
        for f in [ex.submit(globals()[n]) for n in names]: f.result()
