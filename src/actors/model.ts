/** Loads sculpted characters (.bin from tools/creatures) and dresses them: skin, shell fur, living eyes. */
import * as THREE from 'three';
import { mat, U } from '../core/atmos';
import { load } from '../core/load';

export interface EyeSpec { bone: string; c: number[]; r: number; iris: string; lid: string; tilt?: number; yaw?: number; slit?: number; lash?: number; mirror?: boolean; white?: string; glow?: number }
interface Header { name: string; nv: number; ni: number; nf: number; wide: boolean; lo: number[]; ext: number; bones: [string, string | null, number[]][]; eyes?: EyeSpec[]; kind: string; height: number; furLen: number; furTint: number; furRoot?: number; /** 'drawn' mouths open by growing; the rest have a jaw */ mouth?: 'drawn' }
interface Sculpt { h: Header; geo: THREE.BufferGeometry; fur?: THREE.BufferGeometry }
const cache = new Map<string, Promise<Sculpt>>();

export function loadSculpt(name: string): Promise<Sculpt> {
  let p = cache.get(name); if (!p) cache.set(name, (p = fetchSculpt(name))); return p;
}
async function fetchSculpt(name: string): Promise<Sculpt> {
  const b = await load(`${import.meta.env.BASE_URL}models/${name}.bin`);
  const jl = new DataView(b).getUint32(0, true); const h: Header = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, jl)));
  let o = 4 + jl; const take = <T>(C: any, n: number): T => { const a = new C(b, o, n); o += a.byteLength; o += (4 - (o % 4)) % 4; return a; };
  const P = take<Uint16Array>(Uint16Array, h.nv * 4), N = take<Int8Array>(Int8Array, h.nv * 4), K = take<Uint8Array>(Uint8Array, h.nv * 4), SI = take<Uint8Array>(Uint8Array, h.nv * 4), SW = take<Uint8Array>(Uint8Array, h.nv * 4), MT = take<Uint8Array>(Uint8Array, h.nv * 4);
  const I = take<any>(h.wide ? Uint32Array : Uint16Array, h.ni), FI = take<any>(h.wide ? Uint32Array : Uint16Array, h.nf);
  const pos = new Float32Array(h.nv * 3), nor = new Float32Array(h.nv * 3), fur = new Float32Array(h.nv);
  for (let i = 0; i < h.nv; i++) { for (let k = 0; k < 3; k++) { pos[i * 3 + k] = (P[i * 4 + k] / 65535) * h.ext + h.lo[k]; nor[i * 3 + k] = N[i * 4 + k] / 127; } fur[i] = N[i * 4 + 3] / 127; }
  const A = (g: THREE.BufferGeometry) => { g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(K, 4, true)); g.setAttribute('aMt', new THREE.BufferAttribute(MT, 4, true)); g.setAttribute('aFur', new THREE.BufferAttribute(fur, 1)); g.setAttribute('skinIndex', new THREE.BufferAttribute(SI, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(SW, 4, true)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(h.lo[0] + h.ext / 2, h.lo[1] + h.ext / 2, h.lo[2] + h.ext / 2), h.ext * 1.6); return g; };
  const geo = A(new THREE.BufferGeometry()); geo.setIndex(new THREE.BufferAttribute(I, 1));
  let furG: THREE.InstancedBufferGeometry | undefined;
  if (h.nf && h.furLen) { furG = A(new THREE.InstancedBufferGeometry()) as THREE.InstancedBufferGeometry; furG.setIndex(new THREE.BufferAttribute(FI, 1)); }
  return { h, geo, fur: furG };
}

const V_PARS = `attribute vec4 aCol,aMt; attribute float aFur; varying vec4 vCol,vMt; varying float vFur;`;
const TINT = `uniform float uBase; uniform vec4 uTintA; uniform float uGhost;`;
const SRGB = `vec3 lin_(vec3 c){ return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c)); }`;
/** Fur layers, outermost first and then filling in evenly, so far-off animals can be drawn with fewer and keep their shape. */
export function layers(n: number) { const left = Array.from({ length: n }, (_, i) => (i + 1) / n), out = [left.pop()!]; while (left.length) { let bi = 0, bd = -1; left.forEach((v, i) => { const d = Math.min(v, ...out.map((o) => Math.abs(o - v))); if (d > bd + 1e-6) { bd = d; bi = i; } }); out.push(...left.splice(bi, 1)); } return out; }
export class Creature {
  root = new THREE.Group(); body: THREE.SkinnedMesh; shells?: THREE.SkinnedMesh; bones: Record<string, THREE.Bone> = {}; rest: Record<string, THREE.Vector3> = {}; restRot = new Map<string, THREE.Quaternion>(); eyes: THREE.Mesh[] = []; eyeGlow: { value: number }[] = []; h: Header;
  /** Eye expression: open 0..1, smile 0..1 (lower lid), brow -1 angry..1 worried, gaze x/y */
  eye = { open: { value: 1 }, smile: { value: 0 }, brow: { value: 0 }, gaze: { value: new THREE.Vector2() }, pupil: { value: 1 } };
  u = { uTintA: { value: new THREE.Vector4(1, 1, 1, 0) }, uGhost: { value: 0 }, uBase: { value: 0.72 } };
  constructor(s: Sculpt, shells: number) {
    this.h = s.h; this.u.uBase.value = Math.min(0.92, (s.h.furRoot ?? 0.58) + 0.14); const list: THREE.Bone[] = [];
    for (const [n, par, p] of s.h.bones) { const b = new THREE.Bone(); b.name = n; const w = new THREE.Vector3(...(p as [number, number, number])); this.rest[n] = w; b.position.copy(w); if (par) { b.position.sub(this.rest[par]); this.bones[par].add(b); } this.bones[n] = b; list.push(b); }
    const sk = new THREE.Skeleton(list, list.map((b) => new THREE.Matrix4().makeTranslation(-this.rest[b.name].x, -this.rest[b.name].y, -this.rest[b.name].z)));
    const m = mat({ key: 'creature', wrap: 0.35, rim: 0.7, trans: 0, hooks: { uniforms: this.u, vPars: V_PARS, vMain: `vCol=aCol; vMt=aMt; vFur=aFur;`, fPars: `varying vec4 vCol,vMt; varying float vFur; ${TINT}${SRGB}`,
      fColor: `if(uGhost>0.){ float hh=texture2D(uNoise,gl_FragCoord.xy/256.).a; if(hh<uGhost) discard; } diffuseColor.rgb=lin_(vCol.rgb)*mix(1.,uBase,step(.03,vFur)); /* sunshine bleaches skin and cloth more than fur: keep the deep colours deep */ { float dm=max(diffuseColor.r,max(diffuseColor.g,diffuseColor.b)); diffuseColor.rgb*=mix(mix(.5,1.,smoothstep(.12,.75,dm)),1.,step(.03,vFur)); } diffuseColor.rgb=uTintA.a>0.?mix(diffuseColor.rgb,uTintA.rgb,uTintA.a):diffuseColor.rgb*uTintA.rgb; gAO=vCol.a*vCol.a; gGloss=vMt.y; gGlow=vMt.x; gTrans=vMt.w*.8; gRim=.6+vMt.z; if(vMt.z>.1){ float st=texture2D(uNoise,vec2(vObj.x*3.+vObj.z*3.,vObj.y*.5)).a; diffuseColor.rgb*=.9+.2*st; }` }, depthHooks: false });
    this.body = new THREE.SkinnedMesh(s.geo, m); this.body.bind(sk, new THREE.Matrix4()); this.body.castShadow = this.body.receiveShadow = true;
    this.root.add(this.bones.root ?? list[0], this.body);
    if (s.fur && shells > 0) {
      const g = s.fur as THREE.InstancedBufferGeometry; if (!g.getAttribute('aShell') || g.instanceCount !== shells) { const a = new Float32Array(layers(shells)); g.setAttribute('aShell', new THREE.InstancedBufferAttribute(a, 1)); g.instanceCount = shells; }
      const fm = mat({ key: 'fur', wrap: 0.45, rim: 1.1, hooks: { uniforms: { ...this.u, uFurLen: { value: s.h.furLen }, uFurTint: { value: s.h.furTint }, uFurRoot: { value: s.h.furRoot ?? 0.58 } }, vPars: V_PARS + `attribute float aShell; uniform float uFurLen; varying float vS; varying vec3 vN0;`,
        vMain: `vCol=aCol; vMt=aMt; vFur=aFur; vS=aShell; vN0=normal; float ln=uFurLen*aFur; vec3 comb=vec3(sin(uTime*1.7+position.y*9.)*.10,-.62,-.55); comb-=normal*dot(comb,normal); transformed+=normal*ln*aShell*(1.-.22*aShell)+comb*ln*aShell*aShell*.8;`,
        fPars: `varying vec4 vCol,vMt; varying float vFur,vS; varying vec3 vN0; uniform float uFurTint,uFurRoot; ${TINT}${SRGB}`,
        fColor: `vec3 an=abs(vN0); vec2 fu=(an.y>an.x&&an.y>an.z)?vObj.xz:(an.x>an.z?vObj.zy:vObj.xy); float st=texture2D(uNoise,fu*.95).a*.7+texture2D(uNoise,fu*.41+.4).a*.3; float clump=texture2D(uNoise,fu*1.3).r; if(vFur<.03||st*(.72+.5*clump)<vS*vS*.80+.08) discard;
          if(uGhost>0.){ float hh=texture2D(uNoise,gl_FragCoord.xy/256.).a; if(hh<uGhost) discard; }
          diffuseColor.rgb=lin_(vCol.rgb)*mix(uFurRoot,uFurTint,pow(vS,.8))*(uFurRoot*.45+.58+(.34-uFurRoot*.32)*st+.1); diffuseColor.rgb=uTintA.a>0.?mix(diffuseColor.rgb,uTintA.rgb,uTintA.a):diffuseColor.rgb*uTintA.rgb; gAO=vCol.a*vCol.a*mix(uFurRoot,1.,vS); gRim=.4+1.2*vS; gTrans=.18*vS;` }, depthHooks: false });
      this.shells = new THREE.SkinnedMesh(g as any, fm); this.shells.bind(sk, new THREE.Matrix4()); this.shells.receiveShadow = true; this.shells.castShadow = false; this.root.add(this.shells);
      const at = new THREE.Vector3(); this.shells.onBeforeRender = (_r, _s, cam) => { const d = at.setFromMatrixPosition(this.root.matrixWorld).distanceTo(cam.position) * Math.tan((cam as THREE.PerspectiveCamera).fov * 0.00873) / 0.466 / Math.max(0.6, s.h.height); g.instanceCount = d < 8 ? shells : Math.max(d < 26 ? 2 : 1, Math.ceil(shells * (d < 14 ? 0.62 : d < 26 ? 0.4 : 0.2))); };
    }
    const reach = s.h.kind === 'dragon' ? 14 : s.h.kind === 'turtle' ? 8 : s.h.height * 1.9; for (const q of [this.body, this.shells]) if (q) { q.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, s.h.height * 0.5, 0), reach); q.frustumCulled = true; }
    for (const e of s.h.eyes ?? []) this.addEye(e);
    this.root.traverse((o) => { if ((o as THREE.Bone).isBone) this.restRot.set(o.name, o.quaternion.clone()); });
  }
  private addEye(e: EyeSpec) {
    const sx = e.mirror ? -1 : 1; const g = eyeGeo(); const u = { ...this.eye, uIris: { value: new THREE.Color(e.iris) }, uLid: { value: new THREE.Color(e.lid) }, uMir: { value: sx }, uTilt: { value: e.tilt ?? 0 }, uSlit: { value: e.slit ?? 0 }, uLash: { value: e.lash ?? 0 }, uWhite: { value: new THREE.Color(e.white ?? '#fbf7f2') }, uEGlow: { value: e.glow ?? 0 }, uYaw: { value: (e.yaw ?? 0.3) } }; this.eyeGlow.push(u.uEGlow);
    const m = mat({ key: 'eye', wrap: 0.6, rim: 0.2, hooks: { uniforms: { open: u.open, smile: u.smile, brow: u.brow, gaze: u.gaze, pupil: u.pupil, uIris: u.uIris, uLid: u.uLid, uMir: u.uMir, uTilt: u.uTilt, uSlit: u.uSlit, uLash: u.uLash, uWhite: u.uWhite, uEGlow: u.uEGlow, uYaw: u.uYaw, ...this.u }, fPars: `uniform float open,smile,brow,pupil,uMir,uTilt,uSlit,uLash,uEGlow,uYaw; uniform vec2 gaze; uniform vec3 uIris,uLid,uWhite; ${TINT}`,
      fColor: /* glsl */ `if(uGhost>0.){ float hh=texture2D(uNoise,gl_FragCoord.xy/256.).a; if(hh<uGhost) discard; }
        vec3 q=normalize(vObj); float ax=q.x*uMir; float ay=q.y; // ax: + is the outer corner
        vec2 g2=vec2(gaze.x*uMir-uYaw*.30,gaze.y); vec2 p=vec2(ax,ay)-g2; float r=length(p); float ir=.66;
        vec3 c=uWhite*mix(1.,.72,smoothstep(.5,1.,length(vec2(ax,ay)))); float gl=0.;
        float a=atan(p.y,p.x); float fib=.75+.35*texture2D(uNoise,vec2(a*1.27,r*.5)).a; vec3 ic=uIris*fib*mix(1.55,.55,smoothstep(-.35,.45,p.y)); ic=mix(ic,uIris*.18,smoothstep(ir*.74,ir,r));
        float pu=mix(length(p),length(p*vec2(1.9,.82)),uSlit); float pr=.36*pupil; ic=mix(vec3(.012,.01,.02),ic,smoothstep(pr-.03,pr+.03,pu)); c=mix(ic,c,smoothstep(ir-.03,ir+.02,r)); gl=uEGlow*(1.-smoothstep(ir-.03,ir+.02,r))*step(pr,pu);
        float k1=smoothstep(.20,.155,length(p-vec2(-.20*uMir,.24))); float k2=smoothstep(.10,.07,length(p-vec2(.20*uMir,-.20)));
        float slope=(uTilt+brow*-.55)*ax; float up=mix(-.52,.80,open)+slope*mix(1.,.6,open)-ax*ax*.22; float lo=mix(-.86,-.28,smile)*1.-ax*ax*mix(-.45,.5,smile)+slope*.3; lo=mix(-.50,lo,min(1.,open*1.6));
        float lidU=smoothstep(up-.02,up+.02,ay), lidD=smoothstep(lo+.02,lo-.02,ay); float lid=max(lidU,lidD); float sh=smoothstep(up-.34,up,ay); c*=1.-.55*sh;
        c=mix(c,vec3(1.),max(k1,k2*.55)*(1.-lid)); gl=max(gl,k1*.9)*(1.-lid);
        float line=smoothstep(.10+uLash*.07,.03,abs(ay-up-.01))+.55*smoothstep(.055,.015,abs(ay-lo)); vec3 lc=uLid*(.72+.25*lidU); lc=mix(lc,vec3(.05,.03,.045),clamp(line,0.,1.)); c=mix(c,lc,max(lid,clamp(line,0.,1.)*step(-.6,open)));
        diffuseColor.rgb=mix(c,uTintA.rgb,uTintA.a); gGloss=(1.-lid)*.85; gGlow=max(gl,(1.-lid)*.10); gAO=.95;` }, depthHooks: false });
    const mesh = new THREE.Mesh(g, m); mesh.scale.setScalar(e.r); const b = this.bones[e.bone], w = this.rest[e.bone]; mesh.position.set(e.c[0] - w.x, e.c[1] - w.y, e.c[2] - w.z); mesh.rotation.y = sx * (e.yaw ?? 0.3); mesh.receiveShadow = true; b.add(mesh); this.eyes.push(mesh);
  }
  reset() { for (const n in this.bones) { this.bones[n].quaternion.copy(this.restRot.get(n)!); const b = this.bones[n]; const p = b.parent as THREE.Bone; if (p && (p as any).isBone) b.position.copy(this.rest[n]).sub(this.rest[p.name]); else b.position.copy(this.rest[n]); b.scale.setScalar(1); } }
  setGhost(v: number) { this.u.uGhost.value = v; }
}
let eg: THREE.SphereGeometry | null = null; const eyeGeo = () => (eg ??= new THREE.SphereGeometry(1, 28, 20));
export async function creature(name: string, shells = 0) { return new Creature(await loadSculpt(name), shells); }
