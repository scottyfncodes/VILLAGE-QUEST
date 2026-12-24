/**
 * One lighting model for the whole world. Every material goes through `mat()`, so light, haze,
 * cloud shadow, lamps and rim light always agree with each other and with the sky.
 */
import * as THREE from 'three';
import { vnoise, rng } from './noise';

export const LAMPS = 6;
export const U = {
  uTime: { value: 0 }, uWind: { value: new THREE.Vector3(0.8, 0.35, 1) },
  uSunDir: { value: new THREE.Vector3(0.5, 0.6, 0.3).normalize() }, uSunCol: { value: new THREE.Color(1, 0.9, 0.7) },
  uZen: { value: new THREE.Color('#3f7fd0') }, uHor: { value: new THREE.Color('#cfe6f2') }, uGnd: { value: new THREE.Color('#6b7a4a') },
  uFogCol: { value: new THREE.Color('#bcd6e6') }, uFogSun: { value: new THREE.Color('#ffe2b0') },
  /** x density, y height falloff, z base height, w max opacity */
  uFog: { value: new THREE.Vector4(0.0035, 0.02, 0, 1) },
  uCloud: { value: new THREE.Vector3(0.45, 0.35, 0) }, // cover, shadow strength, scroll
  uRim: { value: new THREE.Color(0.5, 0.6, 0.7) },
  uNoise: { value: null as unknown as THREE.Texture },
  uHero: { value: new THREE.Vector4(0, 0, 0, 0.5) },
  /** What the camera is looking at. Leaves on the line between the two dissolve; w is how wide a hole. */
  uFocus: { value: new THREE.Vector4(0, 0, 0, 0) },
  uLamp: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4(0, -999, 0, 1)) },
  uLampCol: { value: Array.from({ length: LAMPS }, () => new THREE.Color(0, 0, 0)) },
  uSniff: { value: 0 }, uSnow: { value: 0 }, uCaustic: { value: 0 }, uAmb: { value: 1 }, /** every window, wick and lantern at once: 1 lit, 0 bedtime */ uGlow: { value: 1 },
};

/** Tileable RGBA noise: r fbm, g fine value noise, b cellular, a white strands. */
export function noiseTexture(size = 256) {
  const d = new Uint8Array(size * size * 4), R = rng(5);
  const cells = Array.from({ length: 144 }, (_, i) => [(i % 12 + R()) / 12, (Math.floor(i / 12) + R()) / 12]);
  const strands = new Float32Array(size * size); for (let i = 0; i < strands.length; i++) strands[i] = R();
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const u = x / size, v = y / size; let f = 0, a = 0.5, n = 0;
    for (let o = 0, p = 4; o < 5; o++, p *= 2) { f += a * vnoise(u * p, v * p, o + 3, p); n += a; a *= 0.55; }
    const g = vnoise(u * 32, v * 32, 9, 32) * 0.6 + vnoise(u * 64, v * 64, 19, 64) * 0.4;
    let m = 9; const cx = Math.floor(u * 12), cy = Math.floor(v * 12);
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = cx + i, Y = cy + j; const c = cells[((Y + 12) % 12) * 12 + ((X + 12) % 12)]; const dx = c[0] + Math.floor(X / 12) - u, dy = c[1] + Math.floor(Y / 12) - v; m = Math.min(m, dx * dx + dy * dy); }
    const k = (y * size + x) * 4; d[k] = Math.min(255, Math.max(0, ((f / n) - 0.5) * 1.7 + 0.5) * 255); d[k + 1] = g * 255; d[k + 2] = Math.min(1, Math.sqrt(m) * 13) * 255; d[k + 3] = strands[y * size + x] * 255;
  }
  const t = new THREE.DataTexture(d, size, size, THREE.RGBAFormat); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}

const PARS = /* glsl */ `
uniform float uTime; uniform vec3 uWind, uSunDir, uSunCol, uZen, uHor, uGnd, uFogCol, uFogSun, uCloud, uRim; uniform vec4 uFog, uHero, uFocus; uniform sampler2D uNoise;
uniform vec4 uLamp[${LAMPS}]; uniform vec3 uLampCol[${LAMPS}]; uniform float uSniff, uSnow, uCaustic, uAmb, uGlow;
float sat(float x){return clamp(x,0.,1.);}
#define SEE_THROUGH(wp,fc) { vec3 c_=(wp)-cameraPosition, a_=uFocus.xyz-cameraPosition; float t_=dot(c_,a_)/max(dot(a_,a_),.01); float k_=smoothstep(2.7,1.7,length(c_)); if(uFocus.w>0.&&t_<.97) k_=max(k_,smoothstep(uFocus.w*(1.1-.35*t_),uFocus.w*.45,length(c_-a_*max(t_,0.)))*step(0.,t_)); if(k_>0.){ float h_=fract(52.9829189*fract(dot(fc,vec2(.06711056,.00583715)))); if(h_<k_*1.02) discard; } }
`;
export const FOG_FN = /* glsl */ `
vec3 hazeColor(vec3 rd){ float s=max(dot(rd,uSunDir),0.); return mix(uFogCol,uFogSun,.65*pow(s,3.)+.35*pow(s,24.)); }
vec3 applyHaze(vec3 col, vec3 wp){
  vec3 v=wp-cameraPosition; float d=length(v); vec3 rd=v/max(d,.001);
  float hy=.5*(wp.y+cameraPosition.y)-uFog.z; float hd=exp(-max(hy,0.)*uFog.y)*.75+.25*exp(-max(min(wp.y,cameraPosition.y)-uFog.z,0.)*uFog.y);
  float f=1.-exp(-d*uFog.x*hd); f=f*f*(1.6-.6*f); return mix(col,hazeColor(rd),min(f,uFog.w)); }
`;
export interface Hooks { vPars?: string; vMain?: string; vNormal?: string; fPars?: string; fColor?: string; fNormal?: string; fEnd?: string; uniforms?: Record<string, THREE.IUniform>; }
export interface MatOpts extends THREE.MeshLambertMaterialParameters { hooks?: Hooks; key?: string; wrap?: number; trans?: number; rim?: number; gloss?: number; glow?: number; depthHooks?: boolean; shadowBlend?: number; }

let uid = 0;
export function mat(o: MatOpts = {}): THREE.MeshLambertMaterial {
  const { hooks: h = {}, key, wrap = 0.25, trans = 0, rim = 0.35, gloss = 0, glow = 0, depthHooks, shadowBlend, ...p } = o;
  const m = new THREE.MeshLambertMaterial(p); const id = key ?? 'm' + uid++;
  m.customProgramCacheKey = () => id;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, h.uniforms ?? {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${PARS}\nvarying vec3 vWP; varying vec3 vObj;\n${h.vPars ?? ''}`)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${h.vNormal ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvObj=position;\n${h.vMain ?? ''}`)
      .replace('#include <project_vertex>', `vec4 wpos_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwpos_=instanceMatrix*wpos_;\n#endif\nwpos_=modelMatrix*wpos_; vWP=wpos_.xyz;\n#include <project_vertex>`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${PARS}\nvarying vec3 vWP; varying vec3 vObj;\nfloat gGloss=0.,gGlow=0.,gTrans=0.,gRim=0.,gAO=1.;\n${FOG_FN}\n${h.fPars ?? ''}`)
      .replace('#include <lights_lambert_pars_fragment>', `#include <lights_lambert_pars_fragment>`.replace('#include <lights_lambert_pars_fragment>', THREE.ShaderChunk.lights_lambert_pars_fragment
        .replace('float dotNL = saturate( dot( geometryNormal, directLight.direction ) );', `float ndl_=dot(geometryNormal,directLight.direction); float dotNL=sat((ndl_+${wrap.toFixed(3)})/(1.+${wrap.toFixed(3)})); dotNL*=dotNL*(.35)+.65;`)))
      .replace('#include <color_fragment>', `#include <color_fragment>\ngGloss=${gloss.toFixed(3)};gGlow=${glow.toFixed(3)};gTrans=${trans.toFixed(3)};gRim=${rim.toFixed(3)};\n${h.fColor ?? ''}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${h.fNormal ?? ''}`)
      .replace('#include <lights_fragment_end>', /* glsl */ `#include <lights_fragment_end>
        vec3 Nw=inverseTransformDirection(normal,viewMatrix); vec3 Vw=normalize(cameraPosition-vWP);
        float cs=texture2D(uNoise,vWP.xz*.0023+vec2(uCloud.z,uCloud.z*.4)).r; float cl=1.-uCloud.y*smoothstep(.45,.7,cs);
        reflectedLight.directDiffuse*=cl;
        vec3 amb=mix(uGnd,mix(uHor,uZen,sat(Nw.y)),sat(Nw.y*.5+.5)); reflectedLight.indirectDiffuse=uAmb*amb*diffuseColor.rgb*gAO;
        float lit=sat(max(reflectedLight.directDiffuse.r,reflectedLight.directDiffuse.g)*3.);
        if(gTrans>0.){ float b=pow(sat(dot(-Vw,uSunDir)*.5+.5),3.)*.8+.2*sat(-dot(Nw,uSunDir)); reflectedLight.directDiffuse+=diffuseColor.rgb*uSunCol*b*gTrans*cl*(.35+.65*lit); }
        /* a lamp is only as bright as the dark around it: by daylight it tints, by night it lights, and several together never add up to a second sun */ vec3 lamps=vec3(0.); for(int i=0;i<${LAMPS};i++){ vec3 L=uLamp[i].xyz-vWP; float d2=dot(L,L); float r=uLamp[i].w; float at=sat(1.-d2/(r*r)); if(at>0.){ float nl=dot(Nw,L)/sqrt(d2+.01); lamps+=uLampCol[i]*at*at*(sat(nl*.6+.4))/(1.+d2*.05); } }
        float lk=max(lamps.r,max(lamps.g,lamps.b)); if(lk>.001){ float by=dot(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse,vec3(.333))/max(dot(diffuseColor.rgb,vec3(.333)),.04); reflectedLight.directDiffuse+=diffuseColor.rgb*lamps/((1.+by*1.3)*(1.+max(lk-.9,0.)*.5)); }
        float fr=pow(1.-sat(dot(Nw,Vw)),3.); reflectedLight.directDiffuse+=uRim*fr*gRim*(.35+.65*sat(Nw.y*.6+.5))*gAO*(.4+diffuseColor.rgb);
        if(gGloss>0.){ vec3 H=normalize(uSunDir+Vw); float sp=pow(sat(dot(Nw,H)),mix(12.,140.,gGloss)); reflectedLight.directDiffuse+=uSunCol*sp*gGloss*1.4*lit*cl; vec3 R=reflect(-Vw,Nw); reflectedLight.directDiffuse+=mix(uGnd,mix(uHor,uZen,sat(R.y)),smoothstep(-.1,.2,R.y))*gGloss*(.12+.6*fr); }
        totalEmissiveRadiance+=diffuseColor.rgb*gGlow;
        if(uCaustic>0.){ vec2 q=vWP.xz*.034+vWP.y*vec2(.012,.009); q+=(texture2D(uNoise,q*.6+uTime*.006).rg-.5)*.09; float c1=texture2D(uNoise,q+uTime*.0045).b, c2=texture2D(uNoise,q*1.23+.3-uTime*.0052).b; float cw=pow(min(c1,c2)*1.25,4.5); reflectedLight.directDiffuse+=diffuseColor.rgb*uSunCol*uCaustic*cw*sat(Nw.y*.75+.3)*exp(min(vWP.y,0.)*.035)*(.35+.65*lit); }`)
      .replace('#include <opaque_fragment>', `outgoingLight=clamp(applyHaze(outgoingLight,vWP),0.,40.);\n${h.fEnd ?? ''}\n#include <opaque_fragment>`);
  };
  if (depthHooks || (h.vMain && depthHooks !== false)) (m as any).depthMat = depthFor(p, h, id);
  return m;
}
/** Shadow pass that follows the same vertex animation. Assign to mesh.customDepthMaterial. */
function depthFor(p: THREE.MeshLambertMaterialParameters, h: Hooks, id: string) {
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: p.map ?? null, alphaTest: p.alphaTest ?? 0, side: p.side ?? THREE.FrontSide });
  d.customProgramCacheKey = () => 'd' + id;
  d.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U, h.uniforms ?? {});
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${PARS}\nvarying vec3 vWP; varying vec3 vObj;\n${h.vPars ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvObj=position; vec3 objectNormal=normal;\n${h.vMain ?? ''}`);
  };
  return d;
}
export function setShadow(mesh: THREE.Mesh, cast = true, receive = true) { mesh.castShadow = cast; mesh.receiveShadow = receive; const dm = (mesh.material as any).depthMat; if (dm) mesh.customDepthMaterial = dm; return mesh; }

/** Wind that moves whole trees slowly and leaf edges quickly. `w` is how much this vertex moves. */
export const WIND = /* glsl */ `vec3 windAt(vec3 wp,float w){ float t=uTime; float g=texture2D(uNoise,wp.xz*.006-uWind.xy*t*.018).r; float b=sin(t*1.3+wp.x*.21+wp.z*.17)*.5+.5; float fl=sin(t*5.+wp.x*2.3+wp.z*1.9+wp.y*1.7)*.25; return vec3(uWind.x,-.12,uWind.y)*uWind.z*w*(g*1.2*b+.18*fl); }`;

export class Sky {
  mesh: THREE.Mesh; u = { uStars: { value: 0 }, uCover: { value: 0.5 }, uCloudLit: { value: new THREE.Color('#fff4e2') }, uCloudShade: { value: new THREE.Color('#8aa6cc') }, uSunSize: { value: 1 }, uMoon: { value: 0 }, uAurora: { value: 0 } };
  constructor() {
    const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: true, uniforms: { ...U, ...this.u } as any,
      vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*mat4(mat3(viewMatrix))*vec4(position*100.,1.); gl_Position=p.xyww; }`,
      fragmentShader: /* glsl */ `${PARS}${FOG_FN} varying vec3 vD; uniform float uStars,uCover,uSunSize,uMoon,uAurora; uniform vec3 uCloudLit,uCloudShade;
      float cl(vec2 p){ float a=texture2D(uNoise,p).r*.62+texture2D(uNoise,p*2.7+.3).r*.26+texture2D(uNoise,p*7.1+.7).g*.12; return a; }
      void main(){ vec3 d=normalize(vD); float y=d.y; vec3 hz=hazeColor(normalize(vec3(d.x,max(d.y,0.)*.3,d.z)));
        vec3 c=mix(uHor,uZen,pow(sat(y),.55)); c=mix(hz,c,smoothstep(-.02,.34,y)); if(y<0.) c=hz;
        float s=max(dot(d,uSunDir),0.); c+=uSunCol*(.10*pow(s,8.)+.28*pow(s,64.)); float day=1.-uMoon;
        c+=uSunCol*smoothstep(1.-.0011*uSunSize,1.-.0008*uSunSize,s)*mix(1.4,7.,day);
        if(uStars>0.&&y>0.){ vec2 q=d.xz/(abs(d.y)+.35)*38.; vec2 id=floor(q); vec4 n=texture2D(uNoise,(id+.5)/256.); vec2 f=fract(q)-.5-(n.xy-.5)*.5; float tw=.6+.4*sin(uTime*(1.+n.b*3.)+n.a*40.); float st=smoothstep(.10*n.a*n.a+.012,.0,length(f))*step(.42,n.a); c+=st*tw*uStars*vec3(.9,.95,1.2)*1.6*smoothstep(0.,.25,y);
          float mw=texture2D(uNoise,vec2(dot(d,normalize(vec3(1,.3,.4))),d.z)*.5).r; c+=uStars*vec3(.16,.13,.3)*smoothstep(.45,.0,abs(dot(d,normalize(vec3(.5,-.35,.75)))))*mw*mw; }
        if(uAurora>0.&&y>0.){ float a=texture2D(uNoise,vec2(d.x/(y+.4)*.35+uTime*.004,.3)).r; float b=smoothstep(.12,.0,abs(d.z/(y+.4)*.25-.1-a*.45+.2)); c+=uAurora*b*mix(vec3(.1,.9,.6),vec3(.6,.3,.95),sat(y*1.6))*(.6+.4*texture2D(uNoise,vec2(d.x*3.,uTime*.01)).g)*.7; }
        if(y>.015){ vec2 p=d.xz/(y+.16)*.10+uCloud.z*.6; float n=cl(p); float th=mix(.72,.34,uCover); float a=smoothstep(th,th+.16,n);
          if(a>0.){ float n2=cl(p+uSunDir.xz*.018+vec2(0.,.004)); float l=sat(.55+(n-n2)*5.); float core=smoothstep(th+.05,th+.34,n); vec3 cc=mix(uCloudLit,uCloudShade,sat(core*.85-(l-.5)*.9)); cc+=uSunCol*pow(s,10.)*(1.-core)*.5; a*=smoothstep(.015,.17,y); c=mix(c,mix(hz,cc,smoothstep(.0,.30,y)),a*.93); } }
        gl_FragColor=vec4(c,1.); }` });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5;
  }
}

export interface Mood { sun: [number, number]; sunCol: string; sunI: number; zen: string; hor: string; gnd: string; amb: number; fog: string; fogSun: string; fogD: number; fogH: number; fogBase?: number; fogMax?: number; cloudLit: string; cloudShade: string; cover: number; stars?: number; moon?: number; aurora?: number; rim: string; rimI: number; exposure: number; sat: number; tint: string; shade: string; bloom: number; rays: number; vig?: number; wind?: number; cloudShadow?: number; snow?: number; /** light rippling over everything under water */ caustic?: number; }
const C = new THREE.Color();
const numKeys = ['sunI', 'amb', 'fogD', 'fogH', 'fogBase', 'fogMax', 'cover', 'stars', 'moon', 'aurora', 'rimI', 'exposure', 'sat', 'bloom', 'rays', 'vig', 'wind', 'cloudShadow', 'snow', 'caustic'] as const;
const colKeys = ['sunCol', 'zen', 'hor', 'gnd', 'fog', 'fogSun', 'cloudLit', 'cloudShade', 'rim', 'tint', 'shade'] as const;
const DEF: any = { fogBase: 0, fogMax: 1, stars: 0, moon: 0, aurora: 0, vig: 0.28, wind: 1, cloudShadow: 0.4, snow: 0, caustic: 0 };
export function mixMood(a: Mood, b: Mood, t: number): Mood {
  const o: any = {}; for (const k of numKeys) o[k] = ((a as any)[k] ?? DEF[k]) * (1 - t) + ((b as any)[k] ?? DEF[k]) * t;
  for (const k of colKeys) o[k] = '#' + new THREE.Color((a as any)[k]).lerp(C.set((b as any)[k]), t).getHexString();
  o.sun = [a.sun[0] * (1 - t) + b.sun[0] * t, a.sun[1] * (1 - t) + b.sun[1] * t]; return o;
}
