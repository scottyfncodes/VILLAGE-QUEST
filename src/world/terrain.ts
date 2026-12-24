/** Landscapes. Each region supplies a height function and a paint function; everything else follows. */
import * as THREE from 'three';
import { mat, U, setShadow, WIND, type Hooks } from '../core/atmos';
import { clamp, lerp } from '../core/noise';

export interface GroundPalette { grass: string; grass2: string; dry: string; path: string; rock: string; rock2: string; sand: string; snow?: string; blade?: string; tip?: string }
/** paint returns weights: path, rock, sand/bare, and grass height 0..1 */
export interface Paint { path: number; rock: number; sand: number; grass: number; snow?: number; tint?: number }
export interface TerrainDef { size: number; res: number; height: (x: number, z: number) => number; paint: (x: number, z: number, y: number, slope: number) => Paint; pal: GroundPalette; cx?: number; cz?: number }

export class Terrain {
  group = new THREE.Group(); hTex: THREE.DataTexture; pTex: THREE.DataTexture; H: Float32Array; n: number; size: number; cx: number; cz: number; uniforms: Record<string, THREE.IUniform>; grassMesh?: THREE.Mesh; def: TerrainDef;
  constructor(d: TerrainDef) {
    this.def = d; const n = (this.n = d.res + 1), S = (this.size = d.size); this.cx = d.cx ?? 0; this.cz = d.cz ?? 0; const H = (this.H = new Float32Array(n * n)); const st = S / d.res;
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) H[j * n + i] = d.height(this.cx - S / 2 + i * st, this.cz - S / 2 + j * st);
    const P = new Uint8Array(n * n * 4), T = new Uint8Array(n * n * 4);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, x = this.cx - S / 2 + i * st, z = this.cz - S / 2 + j * st; const hx = H[j * n + Math.min(n - 1, i + 1)] - H[j * n + Math.max(0, i - 1)], hz = H[Math.min(n - 1, j + 1) * n + i] - H[Math.max(0, j - 1) * n + i]; const sl = Math.hypot(hx, hz) / (2 * st);
      const p = d.paint(x, z, H[k], sl); P[k * 4] = clamp(p.path) * 255; P[k * 4 + 1] = clamp(p.rock) * 255; P[k * 4 + 2] = clamp(p.sand) * 255; P[k * 4 + 3] = clamp(p.grass) * 255; T[k * 4] = clamp(p.snow ?? 0) * 255; T[k * 4 + 1] = clamp(p.tint ?? 0) * 255; }
    this.hTex = new THREE.DataTexture(H, n, n, THREE.RedFormat, THREE.FloatType); this.hTex.minFilter = this.hTex.magFilter = THREE.NearestFilter; this.hTex.needsUpdate = true;
    const mk = (a: Uint8Array) => { const t = new THREE.DataTexture(a, n, n, THREE.RGBAFormat); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }; this.pTex = mk(P); const xTex = mk(T);
    const p = d.pal, C = (c: string) => ({ value: new THREE.Color(c) });
    this.uniforms = { uH: { value: this.hTex }, uP: { value: this.pTex }, uX: { value: xTex }, uTer: { value: new THREE.Vector4(this.cx - S / 2, this.cz - S / 2, S, n) }, cG: C(p.grass), cG2: C(p.grass2), cDry: C(p.dry), cPath: C(p.path), cRock: C(p.rock), cRock2: C(p.rock2), cSand: C(p.sand), cSnow: C(p.snow ?? '#eef4ff'), cBlade: C(p.blade ?? p.grass), cTip: C(p.tip ?? p.grass2) };
    // chunks so off-screen land costs nothing
    const m = mat({ key: 'terrain', wrap: 0.15, rim: 0.12, hooks: { uniforms: this.uniforms, fPars: GROUND, fColor: `vec4 pw,xw; vec3 gc=groundColor(vWP,normalize(vNw),pw,xw); diffuseColor.rgb=gc; gAO=1.-.45*pw.a*.55; gRim*=pw.a+.3*xw.r; gGloss=xw.r*.12;`, vPars: 'varying vec3 vNw;', vMain: 'vNw=normal;', fNormal: `{ float e=.35; vec2 q=vWP.xz; float r=pw.g; if(r>.05){ float a=rockH(vWP), b=rockH(vWP+vec3(e,0.,0.)), c=rockH(vWP+vec3(0.,0.,e)), d3=rockH(vWP+vec3(0.,e,0.)); vec3 nb=vec3(a-b,a-d3,a-c)*1.9*r; normal=normalize(normal+(viewMatrix*vec4(nb,0.)).xyz); } else { float a=texture2D(uNoise,q*.35).g,b=texture2D(uNoise,q*.35+vec2(.01,0.)).g,c=texture2D(uNoise,q*.35+vec2(0.,.01)).g; normal=normalize(normal+(viewMatrix*vec4((a-b)*.7,0.,(a-c)*.7,0.)).xyz*(.4+pw.r)); } }` }, depthHooks: false });
    const cn = Math.max(1, Math.round(d.res / 48)), cq = Math.floor(d.res / cn);
    for (let b = 0; b < cn; b++) for (let a = 0; a < cn; a++) {
      const w = cq + 1, pos = new Float32Array(w * w * 3), nor = new Float32Array(w * w * 3), idx: number[] = [];
      for (let j = 0; j < w; j++) for (let i = 0; i < w; i++) { const I = a * cq + i, J = b * cq + j, k = (j * w + i) * 3; pos[k] = this.cx - S / 2 + I * st; pos[k + 1] = H[J * n + I]; pos[k + 2] = this.cz - S / 2 + J * st; const hx = H[J * n + Math.min(n - 1, I + 1)] - H[J * n + Math.max(0, I - 1)], hz = H[Math.min(n - 1, J + 1) * n + I] - H[Math.max(0, J - 1) * n + I]; const l = Math.hypot(hx, 2 * st, hz); nor[k] = -hx / l; nor[k + 1] = (2 * st) / l; nor[k + 2] = -hz / l; }
      for (let j = 0; j < cq; j++) for (let i = 0; i < cq; i++) { const q = j * w + i; if (Math.abs(pos[q * 3 + 1] - pos[(q + w + 1) * 3 + 1]) < Math.abs(pos[(q + 1) * 3 + 1] - pos[(q + w) * 3 + 1])) idx.push(q, q + w, q + w + 1, q, q + w + 1, q + 1); else idx.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setIndex(idx); g.computeBoundingSphere(); this.group.add(setShadow(new THREE.Mesh(g, m), true, true));
    }
  }
  /** Height of the drawn surface (bilinear, matches what the grass shader samples). */
  y(x: number, z: number) {
    const n = this.n, u = clamp(((x - this.cx) / this.size + 0.5) * (n - 1), 0, n - 1.001), v = clamp(((z - this.cz) / this.size + 0.5) * (n - 1), 0, n - 1.001), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, H = this.H;
    return lerp(lerp(H[j * n + i], H[j * n + i + 1], a), lerp(H[(j + 1) * n + i], H[(j + 1) * n + i + 1], a), b);
  }
  paintAt(x: number, z: number) { const n = this.n, i = clamp(Math.round(((x - this.cx) / this.size + 0.5) * (n - 1)), 0, n - 1), j = clamp(Math.round(((z - this.cz) / this.size + 0.5) * (n - 1)), 0, n - 1), d = this.pTex.image.data as unknown as Uint8Array, k = (j * n + i) * 4; return { path: d[k] / 255, rock: d[k + 1] / 255, sand: d[k + 2] / 255, grass: d[k + 3] / 255 }; }
  slope(x: number, z: number) { const e = 0.6; return Math.hypot(this.y(x + e, z) - this.y(x - e, z), this.y(x, z + e) - this.y(x, z - e)) / (2 * e); }

  /** A carpet of blades that follows the camera; each blade reads height and paint from the terrain. */
  grass(count: number, radius: number, blade = 0.42) {
    const g = new THREE.InstancedBufferGeometry(); const segs = 2; const pos: number[] = [], idx: number[] = [], tw: number[] = [];
    for (let b = 0; b < 4; b++) { const k0 = pos.length / 3; for (let i = 0; i <= segs; i++) { const t = i / segs, w = i === segs ? 0 : 0.5 * (1 - t * 0.35); if (i < segs) { pos.push(-w, t, 0, w, t, 0); tw.push(b, b); } else { pos.push(0, t, 0); tw.push(b); } if (i < segs - 1) { const k = k0 + i * 2; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } else if (i === segs - 1) { const k = k0 + i * 2; idx.push(k, k + 1, k + 2); } } }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(tw, 1)); g.setIndex(idx);
    const side = Math.ceil(Math.sqrt(count)), o = new Float32Array(side * side * 4); let s = 7; const R = () => ((s = (s * 16807) % 2147483647) / 2147483647); const cell = (radius * 2) / side;
    for (let i = 0; i < side * side; i++) { o[i * 4] = ((i % side) + R()) * cell; o[i * 4 + 1] = (Math.floor(i / side) + R()) * cell; o[i * 4 + 2] = R(); o[i * 4 + 3] = R(); }
    g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = side * side;
    const h: Hooks = { uniforms: { ...this.uniforms, uGR: { value: radius }, uGH: { value: blade } }, vPars: `attribute vec4 aO; attribute float aB; uniform float uGR,uGH; varying float vT,vR; varying vec3 vG; uniform highp sampler2D uH; uniform sampler2D uP,uX; uniform vec4 uTer; uniform vec3 cBlade,cTip,cDry; ${WIND}
      float hAt(vec2 p){ vec2 u=clamp((p-uTer.xy)/uTer.z*(uTer.w-1.),vec2(0.),vec2(uTer.w-1.001)); ivec2 i=ivec2(floor(u)); vec2 f=u-vec2(i); return mix(mix(texelFetch(uH,i,0).r,texelFetch(uH,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uH,i+ivec2(0,1),0).r,texelFetch(uH,i+ivec2(1,1),0).r,f.x),f.y); }`,
      vMain: /* glsl */ `vec2 c0=cameraPosition.xz-vec2(viewMatrix[0][2],viewMatrix[2][2])*uGR*.62; vec2 wp=c0-uGR+mod(aO.xy-(c0-uGR),uGR*2.); vec2 tuv=(wp-uTer.xy)/uTer.z; vec4 pt=texture2D(uP,(tuv*(uTer.w-1.)+.5)/uTer.w); float d=distance(wp,cameraPosition.xz); float clump=texture2D(uNoise,wp*.045).r; float hgt=uGH*pt.a*(.55+.75*aO.z)*(.55+.9*clump)*step(aO.w*.55,pt.a)*smoothstep(uGR*1.55,uGR*.95,d)*step(0.,min(min(tuv.x,tuv.y),1.-max(tuv.x,tuv.y)));
        float br=fract(aO.z*7.31+aB*.381); hgt*=.62+.6*br; float t=position.y; vT=t; vR=br; float a=aO.w*6.283+aB*1.93; if(aB>.5) wp+=vec2(cos(a*1.7+aB),sin(a*1.7+aB))*(.07+.10*br); float gy=hAt(wp); vec3 base=vec3(wp.x,gy,wp.y); vec2 fd=vec2(cos(a),sin(a)); vec2 sd=vec2(-fd.y,fd.x); vec3 vd=normalize(cameraPosition-base); sd=normalize(mix(sd,vec2(-vd.z,vd.x),.55));
        float w=.013+.011*aO.z+d*.0011; vec3 pq=base; pq.xz+=sd*position.x*w*1.8; pq.y+=t*hgt; float bend=t*t; pq.xz+=fd*bend*hgt*.42; pq+=windAt(base,bend*hgt*.75);
        vec2 hv=wp-uHero.xz; float hd=length(hv); float push=smoothstep(uHero.w+.35,uHero.w*.4,hd)*step(abs(gy-uHero.y),1.); pq.xz+=hv/max(hd,.05)*push*bend*.32; pq.y-=push*t*hgt*.55;
        if(hgt<.03) pq=vec3(0.,-9999.,0.); transformed=pq; vG=mix(cBlade,cTip,clamp(clump*1.5-.35+aO.z*.3,0.,1.)); vG=mix(vG,cDry,smoothstep(.62,.95,texture2D(uNoise,wp*.021+.37).r+aO.w*.1)*.75);`,
      vNormal: `objectNormal=vec3(0.,1.,0.);`, fPars: `varying float vT,vR; varying vec3 vG;`, fColor: `diffuseColor.rgb=vG*mix(.82,1.24,vT)*(.84+.32*vR); gAO=mix(.74,1.,vT); gTrans=.55*vT; gRim=.35*vT;` };
    const m = mat({ key: 'grass', side: THREE.DoubleSide, wrap: 0.5, hooks: h, depthHooks: false }); const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.castShadow = false; this.grassMesh = mesh; this.group.add(mesh); return mesh;
  }
}
const GROUND = /* glsl */ `varying vec3 vNw; uniform sampler2D uP,uX; uniform vec4 uTer; uniform vec3 cG,cG2,cDry,cPath,cRock,cRock2,cSand,cSnow;
float rockH(vec3 p){ return texture2D(uNoise,p.xz*.09+p.y*.05).r*.6+texture2D(uNoise,vec2(p.x+p.z,p.y*1.9)*.11).r*.6+texture2D(uNoise,vec2(p.x-p.z,p.y)*.41).g*.22; }
vec3 groundColor(vec3 wp, vec3 n, out vec4 pw, out vec4 xw){ vec2 uv=((wp.xz-uTer.xy)/uTer.z*(uTer.w-1.)+.5)/uTer.w; pw=texture2D(uP,uv); xw=texture2D(uX,uv);
  float a=texture2D(uNoise,wp.xz*.045).r,b=texture2D(uNoise,wp.xz*.33).r,f=texture2D(uNoise,wp.xz*1.7).g; vec3 g=mix(cG,cG2,sat(a*1.5-.35+(b-.5)*.5)); g=mix(g,cDry,smoothstep(.62,.95,texture2D(uNoise,wp.xz*.021+.37).r+.05)*.75); g*=.80+.36*f;
  float edge=(b-.5)*.5+(f-.5)*.3; float pa=smoothstep(.36,.62,pw.r+edge*.7); float peb=smoothstep(.20,.09,texture2D(uNoise,wp.xz*.42).b)*smoothstep(.35,.7,b); vec3 pc=cPath*(.78+.42*b)*(.88+.24*f); pc=mix(pc,cRock2*1.1,peb*.7); vec3 c=mix(g,pc,pa);
  c=mix(c,cSand*(.86+.28*f),smoothstep(.3,.6,pw.b+edge*.5)); float rh=rockH(wp); float strata=.5+.5*sin(wp.y*1.9+rh*7.); vec3 rc=mix(cRock,cRock2,sat(rh*1.5-.45+strata*.22)); rc*=.68+.62*smoothstep(.25,.95,rh); rc=mix(rc,cG*1.05,smoothstep(.72,.9,n.y+(b-.5)*.35)*.55*(1.-xw.r)); float rk=smoothstep(.34,.60,pw.g+edge*.45); c=mix(c,rc,rk); pw.g=rk; pw.a*=(1.-rk)*(1.-pa);
  float sn=smoothstep(.40,.60,xw.r+(b-.5)*.55+(n.y-.75)*.9*step(.02,xw.r)); c=mix(c,cSnow*(.90+.13*f),sn); xw.r=sn; pw.r=pa; return c; }`;

/** Far mountains: painted ridgelines with real relief so the light models them at any hour. */
export function backdrop(o: { r: number; h: number; seed: number; col: string; col2: string; snow?: number; segs?: number; width?: number; base?: number; gap?: [number, number, number]; ridge: (x: number, z: number, t: number) => number }) {
  const S = o.segs ?? 300, W = 46, pos: number[] = [], idx: number[] = [], wd = o.width ?? 300;
  for (let i = 0; i <= S; i++) { const a = (i / S) * Math.PI * 2; for (let j = 0; j <= W; j++) { const t = j / W; const r = o.r + t * wd; let y = o.ridge(Math.sin(a) * r, Math.cos(a) * r, t) * o.h; if (o.gap) { let d = Math.abs(((a - o.gap[0] + Math.PI * 3) % (Math.PI * 2)) - Math.PI); y *= lerp(o.gap[2], 1, clamp((d - o.gap[1] * 0.5) / (o.gap[1] * 0.5))); } pos.push(Math.sin(a) * r, y + (o.base ?? -8), Math.cos(a) * r); if (i < S && j < W) { const k = i * (W + 1) + j; idx.push(k, k + W + 1, k + 1, k + 1, k + W + 1, k + W + 2); } } }
  let g: THREE.BufferGeometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = mat({ key: 'backdrop' + (o.snow ? 's' : ''), side: THREE.DoubleSide, wrap: 0.1, rim: 0, hooks: { uniforms: { c1: { value: new THREE.Color(o.col) }, c2: { value: new THREE.Color(o.col2) }, sn: { value: o.snow ?? 9999 } }, vPars: 'varying vec3 vNb;', vMain: 'vNb=normal;', fPars: `varying vec3 vNb; uniform vec3 c1,c2; uniform float sn;`, fColor: `vec3 nn=normalize(vNb); if(nn.y<0.) nn=-nn; float a=texture2D(uNoise,vWP.xz*.006).r,b=texture2D(uNoise,vec2(vWP.x+vWP.z,vWP.y*2.)*.012).r; vec3 rk=mix(c2,c2*.6,b); diffuseColor.rgb=mix(rk,c1*(.75+.5*a),smoothstep(.62,.86,nn.y+(a-.5)*.3)); float s=smoothstep(sn-14.,sn+18.,vWP.y+(b-.5)*60.)*smoothstep(.38,.62,nn.y+(b-.5)*.2); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.92,.95,1.),s);` }, depthHooks: false });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; return mesh;
}
