"""Sculpting kit: build smooth organic characters from signed-distance primitives and
bake them to a compact skinned mesh (.bin) the game loads directly.

A Model has bones, and groups of parts. Parts inside a group melt into each other
(smooth union); separate groups stay crisp against each other (horn, nose, clothes).
Everything per-vertex (colour, fur length, skin weights, occlusion) is derived from the
same distance field, so there are no textures or UVs.
Axes: +Z forward, +Y up, +X is the character's left.
"""
import numpy as np, json, struct, os
from skimage.measure import marching_cubes
import fast_simplification

F = np.float32
def V(*a): return np.array(a, F)
def hexc(h):
    if not isinstance(h, str): return np.array(h, F)
    h = h.lstrip('#'); c = np.array([int(h[i:i+2], 16) for i in (0, 2, 4)], F) / 255
    return c  # stored as sRGB bytes, linearised in the shader

def rotm(rx=0, ry=0, rz=0):
    rx, ry, rz = np.radians([rx, ry, rz])
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    X = np.array([[1,0,0],[0,cx,-sx],[0,sx,cx]]); Y = np.array([[cy,0,sy],[0,1,0],[-sy,0,cy]]); Z = np.array([[cz,-sz,0],[sz,cz,0],[0,0,1]])
    return (Y @ X @ Z).astype(F)

def smin(a, b, k):
    if k <= 0: return np.minimum(a, b)
    h = np.maximum(k - np.abs(a - b), 0) / k
    return np.minimum(a, b) - h * h * k * .25

class Part:
    def __init__(s, kind, bone, color, k, fur, d): s.__dict__.update(d); s.kind=kind; s.bone=bone; s.color=color; s.k=k; s.fur=fur
    def dist(s, P):
        if s.kind == 'ell':
            q = (P - s.c) @ s.R
            k0 = np.linalg.norm(q / s.r, axis=-1); k1 = np.linalg.norm(q / (s.r * s.r), axis=-1)
            return np.where(k0 < 1e-4, -s.r.min(), k0 * (k0 - 1) / np.maximum(k1, 1e-6))
        if s.kind == 'cone':   # round cone from a (r1) to b (r2), optionally flattened along an axis
            q = P
            a, b = s.a, s.b
            if s.flat is not None:
                ax, f = s.flat; ax = ax/np.linalg.norm(ax)
                mid = a; q = P + ((P - mid) @ ax)[..., None] * ax * (1/f - 1)
                b = b + ((b - mid) @ ax) * ax * (1/f - 1)
            ba = b - a; l2 = ba @ ba; rr = s.r1 - s.r2; a2 = max(l2 - rr*rr, 1e-9); il2 = 1/l2
            pa = q - a; y = pa @ ba; z = y - l2
            x = pa * l2 - y[..., None] * ba; x2 = np.einsum('...i,...i', x, x)
            y2 = y*y*l2; z2 = z*z*l2
            k = np.sign(rr)*rr*rr*x2
            d1 = np.sqrt(x2 + z2)*il2 - s.r2; d2 = np.sqrt(x2 + y2)*il2 - s.r1
            d3 = (np.sqrt(np.maximum(x2*a2*il2, 0)) + y*rr)*il2 - s.r1
            d = np.where(np.sign(z)*a2*z2 > k, d1, np.where(np.sign(y)*a2*y2 < k, d2, d3))
            return d * (s.flat[1] if s.flat is not None else 1)
        if s.kind == 'box':
            q = np.abs((P - s.c) @ s.R) - (s.r - s.rd)
            return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - s.rd
        if s.kind == 'tor':    # torus around local Y
            q = (P - s.c) @ s.R; q = q / s.sc
            l = np.hypot(np.hypot(q[..., 0], q[..., 2]) - s.R0, q[..., 1]) - s.r0
            return l * s.sc.min()
        if s.kind == 'fn': return s.fn(P)
    def aabb(s):
        if s.kind == 'ell': m = s.r.max(); return s.c - m, s.c + m
        if s.kind == 'box': m = np.linalg.norm(s.r); return s.c - m, s.c + m
        if s.kind == 'tor': m = (s.R0 + s.r0) * s.sc.max(); return s.c - m, s.c + m
        if s.kind == 'cone':
            r = max(s.r1, s.r2); return np.minimum(s.a, s.b) - r, np.maximum(s.a, s.b) + r
        return s.lo, s.hi

def swapLR(b):
    if isinstance(b, tuple): return tuple(swapLR(x) for x in b)
    if b.endswith('L'): return b[:-1] + 'R'
    if b.endswith('R'): return b[:-1] + 'L'
    return b
MX = V(-1, 1, 1)

class Group:
    def __init__(s, m, name, res, tris, gloss=0., glow=0., paint=None, k=.05, wsoft=None, sheen=0.):
        s.m=m; s.name=name; s.res=res; s.tris=tris; s.gloss=gloss; s.glow=glow; s.paint=paint; s.parts=[]; s.cuts=[]; s.k=k; s.wsoft=wsoft; s.fur=0; s.sheen=sheen; s.trim=None
    def _add(s, kind, bone, color, k, fur, sym, **d):
        k = s.k if k is None else k; fur = s.fur if fur is None else fur
        p = Part(kind, bone, hexc(color), k, fur, d); (s.cuts if d.get('cut') else s.parts).append(p)
        if sym:
            e = dict(d)
            for n in ('c', 'a', 'b'):
                if n in e: e[n] = e[n] * MX
            if 'R' in e: M = np.diag(MX); e['R'] = (M @ e['R'] @ M).astype(F)
            if e.get('flat') is not None: e['flat'] = (e['flat'][0] * MX, e['flat'][1])
            q = Part(kind, swapLR(bone), hexc(color), k, fur, e); (s.cuts if d.get('cut') else s.parts).append(q)
        return s
    def ell(s, bone, c, r, color, rot=(0,0,0), k=None, fur=None, sym=False, cut=False):
        r = V(r, r, r) if np.isscalar(r) else V(*r)
        return s._add('ell', bone, color, k, fur, sym, c=V(*c), r=r, R=rotm(*rot), cut=cut)
    def cone(s, bone, a, b, r1, r2, color, k=None, fur=None, sym=False, flat=None, cut=False):
        if flat is not None: flat = (V(*flat[0]), flat[1])
        return s._add('cone', bone, color, k, fur, sym, a=V(*a), b=V(*b), r1=float(r1), r2=float(r2), flat=flat, cut=cut)
    def box(s, bone, c, r, color, rd=.01, rot=(0,0,0), k=None, fur=None, sym=False, cut=False):
        return s._add('box', bone, color, k, fur, sym, c=V(*c), r=V(*r), rd=rd, R=rotm(*rot), cut=cut)
    def tor(s, bone, c, R0, r0, color, rot=(0,0,0), sc=(1,1,1), k=None, fur=None, sym=False):
        return s._add('tor', bone, color, k, fur, sym, c=V(*c), R0=R0, r0=r0, R=rotm(*rot), sc=V(*sc))
    def fn(s, bone, f, lo, hi, color, k=None, fur=None): return s._add('fn', bone, color, k, fur, False, fn=f, lo=V(*lo), hi=V(*hi))
    def chain(s, bones, pts, rads, color, k=None, fur=None, sym=False, flat=None):
        """A limb or tail: consecutive round cones, one bone per segment. color may be a list."""
        for i in range(len(pts) - 1):
            c = color[i] if isinstance(color, (list, tuple)) else color
            s.cone(bones[min(i, len(bones)-1)], pts[i], pts[i+1], rads[i], rads[i+1], c, k=k, fur=fur, sym=sym, flat=flat)
        return s
    def field(s, P):
        d = np.full(P.shape[:-1], 1e3, F)
        for p in s.parts: d = smin(d, p.dist(P), p.k)
        for p in s.cuts:
            e = -p.dist(P); d = -smin(-d, -e, p.k)
        return d
    def grid(s):
        lo = np.min([p.aabb()[0] for p in s.parts], 0) - 3*s.res - .02*0; hi = np.max([p.aabb()[1] for p in s.parts], 0) + 3*s.res
        n = np.ceil((hi - lo) / s.res).astype(int) + 1
        ax = [lo[i] + np.arange(n[i], dtype=F) * s.res for i in range(3)]
        D = np.full(n, 1e3, F)
        def sub(p, m):
            a, b = p.aabb(); i0 = np.clip(((a - m - lo)/s.res).astype(int), 0, n-1); i1 = np.clip(((b + m - lo)/s.res).astype(int) + 2, 1, n)
            sl = tuple(slice(i0[i], i1[i]) for i in range(3))
            G = np.stack(np.meshgrid(*[ax[i][sl[i]] for i in range(3)], indexing='ij'), -1)
            return sl, p.dist(G).astype(F)
        for p in s.parts: sl, d = sub(p, p.k + 3*s.res); D[sl] = smin(D[sl], d, p.k)
        for p in s.cuts: sl, d = sub(p, p.k + 3*s.res); D[sl] = -smin(-D[sl], d, p.k)
        return D, lo
    def mesh(s):
        D, lo = s.grid()
        v, f, _, _ = marching_cubes(D, 0, spacing=(s.res,)*3); v = (v + lo).astype(F); f = f[:, ::-1] if False else f
        if len(f) > s.tris: v, f = fast_simplification.simplify(v, f.astype(np.int32), target_count=int(s.tris), agg=4)
        v = v.astype(F)
        for _ in range(2): n, d = s.normal(v); v = v - n * np.clip(d, -s.res*.7, s.res*.7)[:, None]
        n, _ = s.normal(v)
        fn = np.cross(v[f[:,1]]-v[f[:,0]], v[f[:,2]]-v[f[:,0]])
        if np.einsum('ij,ij->i', fn, n[f].mean(1)).sum() < 0: f = f[:, ::-1]
        return v, f, n
    def normal(s, v):
        e = max(s.res*.6, .002); g = np.stack([s.field(v + V(*(e*(np.arange(3) == i)))) - s.field(v - V(*(e*(np.arange(3) == i)))) for i in range(3)], -1)
        return (g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-6)).astype(F), s.field(v)

class Model:
    def __init__(s, name, scale=1.): s.name=name; s.bones=[]; s.bi={}; s.groups=[]; s.raw=[]; s.meta={}; s.scale=scale; s.soft=.035; s.tr=.007
    def bone(s, name, parent, pos, sym=False):
        s.bi[name] = len(s.bones); s.bones.append([name, parent, [float(x) for x in pos]])
        if sym: s.bone(swapLR(name), swapLR(parent), (-pos[0], pos[1], pos[2]))
    def group(s, name, res, tris, **k): g = Group(s, name, res, tris, **k); s.groups.append(g); return g
    def eye(s, bone, c, r, sym=True, **k):
        """Eyes are drawn by a dedicated shader in-game; here we only record where they sit."""
        s.meta.setdefault('eyes', []).append(dict(bone=bone, c=list(map(float, c)), r=float(r), **k))
        if sym: s.meta['eyes'].append(dict(bone=swapLR(bone), c=[-float(c[0]), float(c[1]), float(c[2])], r=float(r), mirror=True, **k))
    def slide(s, g, P, lift=0.):
        """Slip points onto the surface of a group (or a little way off it)."""
        P = np.array(P, F)
        for _ in range(14): n, d = g.normal(P); P = (P - n*(d + lift)[:, None]).astype(F)
        return P
    def lips(s, g, pts, r=.0045, col='#3A2229', philtrum=None, corner=.55, bones=True):
        """The line of a closed mouth, drawn on the face itself: `pts` run from the middle to one corner and are
        mirrored. They are guesses; each is slid onto the surface of `g`, and the fur is kept trimmed around them.
        The last stretch hangs from a small bone at each corner, so that a mouth can turn up or down."""
        P = np.array(pts, F); t = np.linspace(0, len(P)-1, 11); i = np.clip(t.astype(int), 0, len(P)-2); u = (t-i)[:, None]
        a, b, c, d = P[np.maximum(i-1, 0)], P[i], P[i+1], P[np.minimum(i+2, len(P)-1)]
        Q = s.slide(g, .5*(2*b + (c-a)*u + (2*a-5*b+4*c-d)*u*u + (3*b-a-3*c+d)*u*u*u)); bones and s.bone('lipL', 'head', Q[-1], sym=True)
        k = s.group('lips', r*.62, 900, k=r*.5, gloss=.15); trim = [Q, Q*MX]
        for j in range(10): k.cone('lipL' if bones and j/10 >= corner else 'head', Q[j], Q[j+1], r*(1 if j < 8 else .8), r*(1 if j < 7 else .72), col, sym=True)
        if philtrum:
            f = s.slide(g, np.linspace(np.array(philtrum, F), Q[0], 5)); trim.append(f)
            for j in range(4): k.cone('head', f[j], f[j+1], r*.8, r*.8, col)
        g.trim = np.concatenate(trim); return Q
    def jaw(s, a, b, r1, r2, col, res=.0065):
        """A lower jaw that shows a tongue and the inside of a mouth when it swings."""
        j = s.group('jaw', res, 800, k=.03)
        if not r2:   # a chin rather than a jaw: `b` is how big it is, `r1` how wide the tongue
            j.ell('jaw', a, b, col); t = s.group('maw', res, 420, k=.01, gloss=.25); t.ell('head', V(*a)+V(0, b[1], .002), (b[0]*.94, b[1], b[2]*.92), '#6E2230'); t.ell('jaw', V(*a)+V(0, b[1]*.72, b[2]*.2), (r1, b[1]*.42, b[2]*.62), '#E77C84')
            z = a[2]+b[2]*.62; j.paint = lambda v, n, c, f: (mix(c, '#8E3340', ss(.62, .88, n[:, 1])), f*(v[:, 2] < z)); return
        j.cone('jaw', a, b, r1, r2, col); j.paint = lambda v, n, c, f: (mix(c, '#8E3340', ss(.62, .88, n[:, 1])), f)
        t = s.group('maw', res, 420, k=.01, gloss=.25); t.cone('head', V(*a)+V(0, r1*.45, 0), V(*b)+V(0, r2*.7, -.004), r1*.84, r2*.84, '#6E2230'); t.ell('jaw', V(*b)+V(0, r2*.80, -r2*.3), (r2*.62, r2*.34, r2*1.2), '#E77C84')
    def gape(s, g, at, w, h, lip='#7A3046', r=None, bone='jaw', inside='#4A0F20', tongue='#E2707F', line=None, sink=0.):
        """A small drawn mouth for faces without a muzzle: a smile, and an opening that hangs from it. The bone sits on
        the line of the lips, so scaling it to nothing shuts the mouth."""
        c = s.slide(g, [at])[0]; s.bones[s.bi[bone]][2] = [float(x) for x in c]; k = s.group('gape', w*.085, 700, k=h*.06, gloss=.2); c = c-V(0, 0, sink)
        k.ell(bone, c+V(0, -h*.22, -w*.16), (w, h*1.1, w*.46), inside); k.ell(bone, c+V(0, h*1.0, 0), (w*2, h, w*2), inside, cut=True, k=h*.06); k.ell(bone, c+V(0, -h*1.02, w*.12), (w*.50, h*.26, w*.24), tongue)
        x, y, z = c+V(0, 0, sink); s.lips(g, line or [(0, y, z), (w*.55, y-h*.08, z), (w*1.0, y+h*.10, z-w*.15), (w*1.34, y+h*.48, z-w*.35)], r=r or w*.115, col=lip, corner=.5)
    def whiskers(s, bone, x, y, z, reach, col='#FFFDF4', w=.0024):
        for sx in (1, -1):
            for a in (.10, .0, -.10):
                p0 = V(sx*x, y+a*.12, z); p1 = V(sx*(x+reach), y+.006+a*.62, z-.035); up = V(0, w, 0)
                s.sheet([p0-up, p0+up, p1], [[0,1,2]], [hexc(col)]*3, [{bone:1}]*3)
    def sheet(s, v, f, col, weights, n=None, glow=0., gloss=0., double=True):
        """A raw surface (wing membranes, hair cards): weights = list of {bone: w} per vertex."""
        s.raw.append((np.array(v, F), np.array(f, np.int32), np.array(col, F), weights, n, glow, gloss, double))
    def bake(s, out):
        P=[];N=[];C=[];A=[];FU=[];SI=[];SW=[];MT=[];I=[];base=0; furI=[]
        allg = s.groups
        for g in s.groups:
            v, f, n = g.mesh(); nv = len(v)
            ds = np.stack([p.dist(v) for p in g.parts], -1)
            soft = (g.wsoft or s.soft)
            w = np.exp(-(ds - ds.min(-1, keepdims=True)) / (soft*.55)); w /= w.sum(-1, keepdims=True)
            cols = np.stack([p.color for p in g.parts]); col = w @ cols; fur = w @ np.array([p.fur for p in g.parts], F)
            if g.paint: col, fur = g.paint(v, n, col, fur)
            if g.trim is not None: fur = fur * ss(.0, 1., np.clip((np.linalg.norm(v[:, None] - g.trim[None], axis=-1).min(1) - s.tr) / (s.tr*3), 0, 1))
            wb = np.exp(-(ds - ds.min(-1, keepdims=True)) / soft); B = np.zeros((nv, len(s.bones)), F)
            for i, p in enumerate(g.parts):
                if isinstance(p.bone, tuple):   # blend from first to second bone along the part
                    a, b = (p.a, p.b) if p.kind == 'cone' else (p.c - V(0,p.r[1],0), p.c + V(0,p.r[1],0))
                    t = np.clip(((v - a) @ (b - a)) / ((b-a) @ (b-a)), 0, 1); t = t*t*(3-2*t)
                    B[:, s.bi[p.bone[0]]] += wb[:, i]*(1-t); B[:, s.bi[p.bone[1]]] += wb[:, i]*t
                else: B[:, s.bi[p.bone]] += wb[:, i]
            idx = np.argsort(-B, 1)[:, :4]; ww = np.take_along_axis(B, idx, 1); ww /= ww.sum(1, keepdims=True)
            ao = np.ones(nv, F); tot = 0
            for h in (.02, .05, .1, .18):
                q = v + n*h*s.scale; d = np.min([gg.field(q) for gg in allg], 0); wt = .5**(h*8); ao -= np.clip((h*s.scale - d)/(h*s.scale), 0, 1)*wt*.22
            ao = np.clip(ao, .25, 1)
            P.append(v); N.append(n); C.append(np.clip(col, 0, 1)); A.append(ao); FU.append(np.clip(fur, 0, 1)); SI.append(idx); SW.append(ww)
            MT.append(np.tile(V(g.glow, g.gloss, g.sheen, 0), (nv, 1))); I.append(f + base)
            ff = f[(fur[f].max(1) > .02)] + base; furI.append(ff); base += nv
        for v, f, col, weights, n, glow, gloss, double in s.raw:
            nv = len(v)
            if n is None:
                n = np.zeros_like(v); fn = np.cross(v[f[:,1]]-v[f[:,0]], v[f[:,2]]-v[f[:,0]])
                for k in range(3): np.add.at(n, f[:, k], fn)
                n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
            si = np.zeros((nv, 4), int); sw = np.zeros((nv, 4), F)
            for i, d in enumerate(weights):
                it = sorted(d.items(), key=lambda x: -x[1])[:4]; t = sum(x[1] for x in it)
                for j, (b, w) in enumerate(it): si[i, j] = s.bi[b]; sw[i, j] = w/t
            gl = np.broadcast_to(np.array(glow, F), (nv,)); go = np.broadcast_to(np.array(gloss, F), (nv,))
            mt = np.stack([gl, go, np.zeros(nv), np.ones(nv)], -1)
            for flip in ((0, 1) if double else (0,)):
                P.append(v); N.append(-n if flip else n); C.append(col); A.append(np.ones(nv, F)); FU.append(np.zeros(nv, F)); SI.append(si); SW.append(sw); MT.append(mt)
                I.append((f[:, ::-1] if flip else f) + base); base += nv
        P=np.concatenate(P);N=np.concatenate(N);C=np.concatenate(C);A=np.concatenate(A);FU=np.concatenate(FU);SI=np.concatenate(SI);SW=np.concatenate(SW);MT=np.concatenate(MT);I=np.concatenate(I);furI=np.concatenate(furI) if furI else np.zeros((0,3),int)
        lo=P.min(0);hi=P.max(0);ext=float((hi-lo).max())
        nv=len(P); u16=np.zeros((nv,4),np.uint16); u16[:,:3]=np.round((P-lo)/ext*65535)
        nn=np.zeros((nv,4),np.int8); nn[:,:3]=np.round(N*127); nn[:,3]=np.round(FU*127)
        cc=np.zeros((nv,4),np.uint8); cc[:,:3]=np.round(C*255); cc[:,3]=np.round(A*255)
        sw=np.round(SW*255).astype(int); sw[:,0]+=255-sw.sum(1); sw=sw.astype(np.uint8)
        blobs=[u16.tobytes(),nn.tobytes(),cc.tobytes(),SI.astype(np.uint8).tobytes(),sw.tobytes(),np.round(np.clip(MT,0,1)*255).astype(np.uint8).tobytes(),I.astype(np.uint32 if nv>65535 else np.uint16).tobytes(),furI.astype(np.uint32 if nv>65535 else np.uint16).tobytes()]
        hdr=dict(name=s.name,nv=nv,ni=int(I.size),nf=int(furI.size),wide=bool(nv>65535),lo=[float(x) for x in lo],ext=ext,bones=s.bones,scale=s.scale,**s.meta)
        j=json.dumps(hdr,separators=(',',':')).encode(); j+=b' '*(-len(j)%4)
        path=os.path.join(out,s.name+'.bin')
        with open(path,'wb') as fh:
            fh.write(struct.pack('<I',len(j))); fh.write(j)
            for b in blobs: fh.write(b); fh.write(b'\0'*(-len(b)%4))
        print(f'{s.name}: {nv} verts {I.size//3} tris fur {furI.size//3} bones {len(s.bones)} {os.path.getsize(path)//1024}KB', flush=True)

def noise3(p, f=1., seed=0):
    """Cheap smooth value noise for painting markings."""
    q = p*f + seed*17.3; i = np.floor(q).astype(np.int64); u = q - i; u = u*u*(3-2*u)
    def h(o):
        a = i + np.array(o); n = (a[...,0]*374761393 + a[...,1]*668265263 + a[...,2]*2147483647*3) & 0xffffffff
        n = ((n ^ (n >> 13))*1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffff)/65535.
    r = 0
    for x in (0,1):
        for y in (0,1):
            for z in (0,1):
                r = r + h((x,y,z))*(u[...,0] if x else 1-u[...,0])*(u[...,1] if y else 1-u[...,1])*(u[...,2] if z else 1-u[...,2])
    return r.astype(F)
def ss(a, b, x): t = np.clip((x-a)/(b-a), 0, 1); return t*t*(3-2*t)
def mix(c, c2, t): return c*(1-t[:, None]) + hexc(c2)*t[:, None]
