import * as THREE from 'three';
import { U, Sky, noiseTexture, LAMPS, type Mood } from './atmos';
import { clamp, damp } from './noise';

export interface Quality { name: string; dpr: number; msaa: number; shadow: number; grass: number; shells: number; rays: boolean; far: number; }
export const TIERS: Record<string, Quality> = {
  low: { name: 'low', dpr: 1, msaa: 0, shadow: 1024, grass: 9000, shells: 5, rays: false, far: 1400 },
  medium: { name: 'medium', dpr: 1.35, msaa: 2, shadow: 1536, grass: 20000, shells: 8, rays: true, far: 1800 },
  high: { name: 'high', dpr: 1.6, msaa: 4, shadow: 2048, grass: 46000, shells: 13, rays: true, far: 2200 },
};
export interface Lamp { p: THREE.Vector3; r: number; c: THREE.Color; i: number; flicker?: number; on?: boolean }

const FSQ = `varying vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`;

export class Engine {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(50, 1, 0.12, 2200);
  sun = new THREE.DirectionalLight(0xffffff, 1); sky = new Sky(); q: Quality; lamps: Lamp[] = []; focus = new THREE.Vector3();
  shadowSpan = 38; time = 0; mood!: Mood; scale = 1; private avg = 16; private slow = 0; autoScale = true;
  /** A close-up can be stopped down a little when the sun is full in somebody's face. */ stop = 1;
  grade = { exposure: 1, sat: 1, tint: new THREE.Color(1, 1, 1), shade: new THREE.Color(0, 0, 0), bloom: 0.5, rays: 0.5, vig: 0.3 };
  /** 1 = fully open. The storybook iris closes to 0 between scenes. */
  iris = 1; fade = 0; dof = 0; dofDist = 5; flash = 0; letter = 0; underwater = 0; streak = 0;
  private rt!: THREE.WebGLRenderTarget; private chain: THREE.WebGLRenderTarget[] = []; private ray: THREE.WebGLRenderTarget[] = [];
  private quad: THREE.Mesh; private qs = new THREE.Scene(); private qc = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1); private mats: Record<string, THREE.ShaderMaterial> = {};
  constructor(canvas: HTMLCanvasElement, tier: string) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: false });
    this.renderer.info.autoReset = false; this.renderer.toneMapping = THREE.NoToneMapping; this.renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap; this.q = TIERS[tier] ?? TIERS.high;
    U.uNoise.value = noiseTexture();
    this.scene.add(this.sun, this.sun.target, this.sky.mesh); this.sun.castShadow = true; this.setShadow(); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05; this.sun.shadow.radius = 2.2;
    this.quad = new THREE.Mesh(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3))); this.quad.frustumCulled = false; this.qs.add(this.quad);
    this.buildPost(); addEventListener('resize', () => this.resize()); this.resize();
  }
  setShadow() { const s = this.sun.shadow; s.mapSize.set(this.q.shadow, this.q.shadow); s.map?.dispose(); (s as any).map = null; }
  setTier(t: string) { this.q = TIERS[t]; this.scale = 1; this.setShadow(); this.resize(); }
  resize() {
    const w = innerWidth, h = innerHeight, d = Math.min(devicePixelRatio || 1, this.q.dpr) * this.scale; this.renderer.setPixelRatio(d); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.far = this.q.far; this.camera.updateProjectionMatrix();
    const W = Math.max(2, Math.floor(w * d)), H = Math.max(2, Math.floor(h * d)); this.rt?.dispose(); this.chain.forEach((r) => r.dispose()); this.ray.forEach((r) => r.dispose());
    const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
    this.rt = new THREE.WebGLRenderTarget(W, H, { ...o, samples: this.q.msaa, depthBuffer: true }); this.rt.depthTexture = new THREE.DepthTexture(W, H, THREE.UnsignedIntType);
    this.chain = []; let a = W, b = H; for (let i = 0; i < 6; i++) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); this.chain.push(new THREE.WebGLRenderTarget(a, b, { ...o, depthBuffer: false })); }
    this.ray = [0, 1].map(() => new THREE.WebGLRenderTarget(Math.max(2, W >> 2), Math.max(2, H >> 2), { ...o, depthBuffer: false }));
  }
  private buildPost() {
    const mk = (n: string, u: any, f: string) => (this.mats[n] = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: u, vertexShader: FSQ, fragmentShader: `varying vec2 vUv;\n${f}` }));
    mk('down', { t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 0 } }, `uniform sampler2D t; uniform vec2 px; uniform float first; vec3 s(vec2 o){ vec3 c=texture2D(t,vUv+o*px).rgb; c=min(c,vec3(12.)); return c; }
      void main(){ vec3 c=s(vec2(0.))*.25+(s(vec2(1.,1.))+s(vec2(-1.,1.))+s(vec2(1.,-1.))+s(vec2(-1.,-1.)))*.1875; gl_FragColor=vec4(c,1.); }`);
    mk('up', { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, `uniform sampler2D t; uniform vec2 px; uniform float k; void main(){ vec3 c=vec3(0.); c+=texture2D(t,vUv+px*vec2(-1.,-1.)).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb+texture2D(t,vUv+px*vec2(1.,1.)).rgb; c+=2.*(texture2D(t,vUv+px*vec2(1.,0.)).rgb+texture2D(t,vUv+px*vec2(-1.,0.)).rgb+texture2D(t,vUv+px*vec2(0.,1.)).rgb+texture2D(t,vUv+px*vec2(0.,-1.)).rgb)+4.*texture2D(t,vUv).rgb; gl_FragColor=vec4(c/16.*k,1.); }`);
    this.mats.up.blending = THREE.CustomBlending; this.mats.up.blendSrc = THREE.OneFactor; this.mats.up.blendDst = THREE.OneFactor; this.mats.up.transparent = true;
    mk('mask', { t: { value: null }, dep: { value: null }, sun: { value: new THREE.Vector2() }, asp: { value: 1 } }, `uniform sampler2D t,dep; uniform vec2 sun; uniform float asp; void main(){ float d=texture2D(dep,vUv).r; vec3 c=texture2D(t,vUv).rgb; vec2 q=(vUv-sun)*vec2(asp,1.); float f=exp(-dot(q,q)*5.); gl_FragColor=vec4(d>=.99999?min(c,vec3(3.))*f:vec3(0.),1.); }`);
    mk('ray', { t: { value: null }, sun: { value: new THREE.Vector2() }, len: { value: 0.5 } }, `uniform sampler2D t; uniform vec2 sun; uniform float len; void main(){ vec2 d=(sun-vUv)*len/12.; vec2 p=vUv; vec3 c=vec3(0.); float w=1.,s=0.; for(int i=0;i<12;i++){ c+=texture2D(t,p).rgb*w; s+=w; w*=.93; p+=d; } gl_FragColor=vec4(c/s,1.); }`);
    mk('comp', { t: { value: null }, bl: { value: null }, half1: { value: null }, half2: { value: null }, ry: { value: null }, dep: { value: null }, bloom: { value: 0.5 }, rays: { value: 0 }, sunCol: { value: new THREE.Color() }, expo: { value: 1 }, sat_: { value: 1 }, tint: { value: new THREE.Color() }, shade: { value: new THREE.Color() }, vig: { value: 0.3 }, asp: { value: 1 }, iris: { value: 1 }, fade: { value: 0 }, dof: { value: 0 }, dofD: { value: 5 }, nf: { value: new THREE.Vector2() }, flash: { value: 0 }, time: { value: 0 }, under: { value: 0 }, sniff: U.uSniff, nz: U.uNoise, streak: { value: 0 } },
      `uniform sampler2D t,bl,half1,half2,ry,dep,nz; uniform float bloom,rays,expo,sat_,vig,asp,iris,fade,dof,dofD,flash,time,under,sniff,streak; uniform vec3 sunCol,tint,shade; uniform vec2 nf;
      /* bright things keep their colour and their edges: above the knee, light counts for less and less */ vec3 knee(vec3 x){ float m=max(x.r,max(x.g,x.b)); return m>.45?x*((.45+log(1.+(m-.45)*2.2)/2.2)/m):x; }
      vec3 film(vec3 x){ x=knee(clamp(x,0.,40.)); vec3 a=x*(x*2.35+.045); vec3 b=x*(x*2.25+.62)+.155; return clamp(a/b,0.,1.); }
      void main(){ vec2 uv=vUv; if(under>0.) uv+=vec2(sin(uv.y*18.+time*1.4),cos(uv.x*15.+time*1.1))*.0022*under;
        vec3 c=texture2D(t,uv).rgb;
        if(streak>0.){ vec2 q=uv-.5; vec3 a=c; for(int i=1;i<6;i++) a+=texture2D(t,uv-q*float(i)*.012*streak*dot(q,q)*4.).rgb; c=a/6.; }
        if(dof>0.){ float z=texture2D(dep,uv).r*2.-1.; float d=2.*nf.x*nf.y/(nf.y+nf.x-z*(nf.y-nf.x)); float coc=clamp((d-dofD*1.35)/(dofD*2.2),0.,1.)+clamp((dofD*.55-d)/(dofD*.4),0.,1.); coc=min(coc,1.)*dof; c=mix(c,texture2D(half1,uv).rgb,smoothstep(0.,.5,coc)); c=mix(c,texture2D(half2,uv).rgb,smoothstep(.35,1.,coc)*.85); }
        vec3 b=texture2D(bl,uv).rgb; c=mix(c,b,.10*bloom)+max(b-1.1,0.)*.32*bloom; c+=texture2D(ry,uv).rgb*sunCol*rays;
        if(sniff>0.){ float l=dot(c,vec3(.3,.59,.11)); vec3 g=mix(vec3(l)*vec3(.62,.66,.95),c,smoothstep(.55,1.3,max(c.r,max(c.g,c.b))-l*.35)); c=mix(c,g,sniff*.78); }
        c*=expo; vec2 q=(uv-.5)*vec2(mix(asp,1.,.45),1.); c*=1.-vig*smoothstep(.18,.95,dot(q,q)*1.9);
        c=film(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,sat_); c=c*mix(vec3(1.),tint,.9)+shade*(1.-l)*(1.-l)*.5;
        c=pow(clamp(c,0.,1.),vec3(1./2.2)); c=c*c*(3.-2.*c)*.22+c*.78;
        c+=flash; c+=(texture2D(nz,gl_FragCoord.xy/256.).a-.5)/170.;
        if(iris<1.){ vec2 p=(vUv-.5)*vec2(asp,1.); float r=length(p); float a=atan(p.y,p.x); float w=iris*(.62*max(asp,1.)+.1)*(1.+.018*sin(a*9.+time)); float e=smoothstep(w,w-.012,r); vec3 paper=vec3(.055,.045,.085); float ring=smoothstep(.02,.0,abs(r-w-.008))*step(.002,iris); c=mix(paper+ring*vec3(1.,.76,.36)*.9,c,e); }
        c=mix(c,vec3(.055,.045,.085),fade); gl_FragColor=vec4(c,1.); }`);
  }
  private pass(n: string, out: THREE.WebGLRenderTarget | null, clear = false) { this.quad.material = this.mats[n]; const r = this.renderer; r.setRenderTarget(out); if (clear) r.clear(); const ac = r.autoClear; r.autoClear = false; r.render(this.qs, this.qc); r.autoClear = ac; }
  applyMood(m: Mood) {
    this.mood = m; const az = THREE.MathUtils.degToRad(m.sun[0]), el = THREE.MathUtils.degToRad(m.sun[1]); U.uSunDir.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el));
    U.uSunCol.value.set(m.sunCol).multiplyScalar(m.sunI); this.sun.color.copy(U.uSunCol.value).multiplyScalar(1); this.sun.intensity = Math.PI;
    U.uZen.value.set(m.zen); U.uHor.value.set(m.hor); U.uGnd.value.set(m.gnd); U.uAmb.value = m.amb;
    U.uFogCol.value.set(m.fog); U.uFogSun.value.set(m.fogSun); U.uFog.value.set(m.fogD, m.fogH, m.fogBase ?? 0, m.fogMax ?? 1); U.uCloud.value.x = m.cover; U.uCloud.value.y = m.cloudShadow ?? 0.4; U.uRim.value.set(m.rim).multiplyScalar(m.rimI); U.uSnow.value = m.snow ?? 0; U.uCaustic.value = m.caustic ?? 0; U.uWind.value.z = m.wind ?? 1;
    const s = this.sky.u; s.uCover.value = m.cover; s.uCloudLit.value.set(m.cloudLit); s.uCloudShade.value.set(m.cloudShade); s.uStars.value = m.stars ?? 0; s.uMoon.value = m.moon ?? 0; s.uAurora.value = m.aurora ?? 0; s.uSunSize.value = m.moon ? 1.5 : 1.2;
    const g = this.grade; g.exposure = m.exposure; g.sat = m.sat; g.tint.set(m.tint).convertLinearToSRGB(); g.shade.set(m.shade); g.bloom = m.bloom; g.rays = m.rays; g.vig = m.vig ?? 0.28;
  }
  private pickLamps() {
    const f = this.focus; const near = this.lamps.filter((l) => l.on !== false).map((l) => ({ l, d: l.p.distanceTo(f) - l.r * 0.6 })).sort((a, b) => a.d - b.d);
    for (let i = 0; i < LAMPS; i++) { const e = near[i]; const v = U.uLamp.value[i], c = U.uLampCol.value[i]; if (e && e.d < 70) { v.set(e.l.p.x, e.l.p.y, e.l.p.z, e.l.r); const fl = 1 + (e.l.flicker ?? 0) * (Math.sin(this.time * 9 + e.l.p.x) * 0.5 + Math.sin(this.time * 23 + e.l.p.z) * 0.3); c.copy(e.l.c).multiplyScalar(e.l.i * fl); } else { v.set(0, -9999, 0, 0.01); c.setRGB(0, 0, 0); } }
  }
  update(dt: number) { this.time += dt; U.uTime.value = this.time; U.uCloud.value.z = this.time * 0.0009; }
  render(dt: number) {
    const r = this.renderer, cam = this.camera; r.info.reset(); this.pickLamps(); if (this.calm) this.shake = 0; if (this.shake > 0) { cam.position.x += (Math.random() - 0.5) * this.shake; cam.position.y += (Math.random() - 0.5) * this.shake; this.shake = damp(this.shake, 0, 4, dt); if (this.shake < 0.002) this.shake = 0; }
    // keep the shadow camera on the focus point, snapped to texels so edges never crawl
    const sp = this.shadowSpan, sc = this.sun.shadow.camera; if (sc.right !== sp) { sc.left = -sp; sc.right = sp; sc.top = sp; sc.bottom = -sp; sc.near = 1; sc.far = 320; sc.updateProjectionMatrix(); }
    const L = U.uSunDir.value; const fwd = cam.getWorldDirection(new THREE.Vector3()); const c = this.focus.clone().addScaledVector(fwd.setY(0).normalize(), sp * 0.42); const tx = (sp * 2) / this.q.shadow; const right = new THREE.Vector3(0, 1, 0).cross(L).normalize(), up = L.clone().cross(right); const a = Math.round(c.dot(right) / tx) * tx, b = Math.round(c.dot(up) / tx) * tx, d = c.dot(L); c.copy(right).multiplyScalar(a).addScaledVector(up, b).addScaledVector(L, d);
    this.sun.target.position.copy(c); this.sun.position.copy(c).addScaledVector(L, 160); this.sun.target.updateMatrixWorld();
    r.setRenderTarget(this.rt); r.render(this.scene, cam);
    const m = this.mats; let src = this.rt.texture, w = this.rt.width, h = this.rt.height;
    for (const t of this.chain) { m.down.uniforms.t.value = src; m.down.uniforms.px.value.set(1 / w, 1 / h); this.pass('down', t); src = t.texture; w = t.width; h = t.height; }
    let rays = 0; const sp2 = L.clone().multiplyScalar(500).add(cam.position).project(cam); const facing = L.dot(cam.getWorldDirection(new THREE.Vector3()));
    if (this.q.rays && this.grade.rays > 0 && facing > 0.05) { const s = new THREE.Vector2(sp2.x * 0.5 + 0.5, sp2.y * 0.5 + 0.5); rays = this.grade.rays * clamp(facing * 2 - 0.1) * clamp(1.6 - Math.max(Math.abs(sp2.x), Math.abs(sp2.y)) * 0.6);
      if (rays > 0.01) { m.mask.uniforms.t.value = this.chain[0].texture; m.mask.uniforms.dep.value = this.rt.depthTexture; m.mask.uniforms.sun.value.copy(s); m.mask.uniforms.asp.value = cam.aspect; this.pass('mask', this.ray[0]); for (let i = 0; i < 2; i++) { m.ray.uniforms.t.value = this.ray[i % 2].texture; m.ray.uniforms.sun.value.copy(s); m.ray.uniforms.len.value = i ? 0.25 : 0.85; this.pass('ray', this.ray[(i + 1) % 2]); } } }
    // blur levels double as the depth-of-field source, so keep level 0/1 before the bloom upsample adds to them
    for (let i = this.chain.length - 1; i > 2; i--) { m.up.uniforms.t.value = this.chain[i].texture; m.up.uniforms.px.value.set(1 / this.chain[i].width, 1 / this.chain[i].height); m.up.uniforms.k.value = 0.85; this.pass('up', this.chain[i - 1]); }
    const u = m.comp.uniforms; u.t.value = this.rt.texture; u.bl.value = this.chain[2].texture; u.half1.value = this.chain[0].texture; u.half2.value = this.chain[1].texture; u.ry.value = this.ray[0].texture; u.dep.value = this.rt.depthTexture; const g = this.grade;
    u.bloom.value = g.bloom; u.rays.value = rays; u.sunCol.value.copy(U.uSunCol.value); u.expo.value = g.exposure * this.stop; u.sat_.value = g.sat; u.tint.value.copy(g.tint); u.shade.value.copy(g.shade); u.vig.value = g.vig; u.asp.value = cam.aspect; u.iris.value = this.iris; u.fade.value = this.fade; u.dof.value = this.dof; u.dofD.value = this.dofDist; u.nf.value.set(cam.near, cam.far); u.flash.value = this.flash; u.time.value = this.time; u.under.value = this.underwater; u.streak.value = this.streak;
    this.pass('comp', null);
    if (this.autoScale) this.adapt(dt);
  }
  shake = 0; /** Screen shake off, by request. */ calm = false;
  /** Quietly trade resolution for smoothness on slower devices. */
  /** Follows the device: resolution first, then a whole quality level, and creeps back up when there is room. */
  autoTier = false;
  private adapt(dt: number) { this.avg = this.avg * 0.97 + Math.min(dt * 1000, 100) * 0.03; this.slow += dt; if (this.slow < 2.5) return; if (this.autoTier && this.avg > 30 && this.scale <= 0.68 && this.q.name !== 'low') { this.slow = 0; this.setTier(this.q.name === 'high' ? 'medium' : 'low'); } else if (this.avg > 24 && this.scale > 0.55) { this.scale = Math.max(0.55, this.scale - 0.12); this.slow = 0; this.resize(); } else if (this.avg < 17.3 && this.scale < 1 && this.slow > 14) { this.scale = Math.min(1, this.scale + 0.1); this.slow = 0; this.resize(); } }
}
