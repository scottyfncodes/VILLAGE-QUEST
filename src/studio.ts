/** Character studio (dev only): /studio.html?m=fox,cat&yaw=30&dist=3 */
import * as THREE from 'three';
import { Engine } from './core/engine';
import { creature } from './actors/model';
import { mat, setShadow } from './core/atmos';
import { MOODS } from './world/moods';
import { speech } from './core/speech';
import * as Anim from './actors/anim';
const q = new URLSearchParams(location.search); const n = (k: string, d: number) => Number(q.get(k) ?? d);
const e = new Engine(document.getElementById('c') as HTMLCanvasElement, q.get('tier') ?? 'high'); e.autoScale = false; (window as any).e = e;
e.applyMood((MOODS as any)[q.get('mood') ?? 'gold']); e.scene.add(setShadow(new THREE.Mesh(new THREE.CircleGeometry(60, 40).rotateX(-Math.PI / 2), mat({ color: '#7d9a4c' })), false, true));
const names = (q.get('m') ?? (q.has('keep') ? '' : 'fox')).split(',').filter(Boolean); const gap = n('gap', 1.4); const acts: any[] = [];
for (const [i, nm] of names.entries()) { const c = await creature(nm, e.q.shells); c.root.position.x = (i - (names.length - 1) / 2) * -gap; c.root.rotation.y = THREE.MathUtils.degToRad(n('rot', 0)); e.scene.add(c.root); const a = Anim.animatorFor(c); a.state = q.get('a') ?? 'idle'; a.speed = n('speed', 0); a.emotion = (q.get('emo') ?? 'neutral') as typeof a.emotion; if (q.has('say')) a.say(speech(q.get('say')!)); (window as any).acts = acts; acts.push(a); }
if (q.has('bg')) { e.sky.mesh.visible = false; e.scene.children.forEach((o) => { if ((o as THREE.Mesh).geometry instanceof THREE.CircleGeometry) o.visible = false; }); e.scene.add(new THREE.Mesh(new THREE.SphereGeometry(80, 16, 12), new THREE.MeshBasicMaterial({ color: '#' + q.getAll('bg').pop(), side: THREE.BackSide }))); }
if (q.has('keep')) { const { KEEPS } = await import('./studio-keep'), { Kit, propMat } = await import('./world/kit'); const K = KEEPS[q.get('keep')!], k = new Kit(3); K.make(k); const m = k.build(propMat()); m.scale.setScalar(K.s); m.position.y = 0.02 + (K.s > 1 ? 0.18 : 0); e.scene.add(m); }
const yaw = THREE.MathUtils.degToRad(n('yaw', 25)), d = n('dist', 3.2), h = n('h', 0.9), ty = n('ty', 0.6); e.camera.position.set(Math.sin(yaw) * d, h, Math.cos(yaw) * d); e.camera.fov = n('fov', 32); e.camera.updateProjectionMatrix(); e.camera.lookAt(0, ty, 0); e.focus.set(0, 0, 0); e.shadowSpan = 5 + names.length * gap;
const t = n('t', 1.2); for (let k = 0; k < 60; k++) { e.update(t / 60); for (const a of acts) a.update(t / 60); } if (q.has('port')) { const c = acts[0].c, H = c.h.height, z = n('zoom', 1); c.root.updateMatrixWorld(true); const hp = c.bones.head.getWorldPosition(new THREE.Vector3()); hp.y += H * n('up', 0.02); hp.x += n('sx', 0); e.camera.fov = 26; e.camera.updateProjectionMatrix(); e.camera.position.set(hp.x + Math.sin(yaw) * H * 1.75 * z, hp.y + H * 0.06, hp.z + Math.cos(yaw) * H * 1.75 * z); e.camera.lookAt(hp); }
/** Lets a film strip be taken: move on by `s` seconds in small steps and draw. */ (window as any).step = (s: number) => { for (let k = 0; k < s * 60; k++) { e.update(1 / 60); for (const a of acts) a.update(1 / 60); } e.render(0.016); };
e.render(0.016); (window as any).ready = true;
