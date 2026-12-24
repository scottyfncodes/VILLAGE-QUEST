/** Character studio (dev only): /studio.html?m=fox,cat&yaw=30&dist=3 */
import * as THREE from 'three';
import { Engine } from './core/engine';
import { creature } from './actors/model';
import { mat, setShadow } from './core/atmos';
import { MOODS } from './world/moods';
import * as Anim from './actors/anim';
const q = new URLSearchParams(location.search); const n = (k: string, d: number) => Number(q.get(k) ?? d);
const e = new Engine(document.getElementById('c') as HTMLCanvasElement, q.get('tier') ?? 'high'); e.autoScale = false; (window as any).e = e;
e.applyMood((MOODS as any)[q.get('mood') ?? 'gold']); e.scene.add(setShadow(new THREE.Mesh(new THREE.CircleGeometry(60, 40).rotateX(-Math.PI / 2), mat({ color: '#7d9a4c' })), false, true));
const names = (q.get('m') ?? 'fox').split(','); const gap = n('gap', 1.4); const acts: any[] = [];
for (const [i, nm] of names.entries()) { const c = await creature(nm, e.q.shells); c.root.position.x = (i - (names.length - 1) / 2) * -gap; c.root.rotation.y = THREE.MathUtils.degToRad(n('rot', 0)); e.scene.add(c.root); const a = Anim.animatorFor(c); a.state = q.get('a') ?? 'idle'; a.speed = n('speed', 0); a.emotion = (q.get('emo') ?? 'neutral') as typeof a.emotion; (window as any).acts = acts; acts.push(a); }
const yaw = THREE.MathUtils.degToRad(n('yaw', 25)), d = n('dist', 3.2), h = n('h', 0.9), ty = n('ty', 0.6); e.camera.position.set(Math.sin(yaw) * d, h, Math.cos(yaw) * d); e.camera.fov = n('fov', 32); e.camera.updateProjectionMatrix(); e.camera.lookAt(0, ty, 0); e.focus.set(0, 0, 0); e.shadowSpan = 5 + names.length * gap;
const t = n('t', 1.2); for (let k = 0; k < 60; k++) { e.update(t / 60); for (const a of acts) a.update(t / 60); } e.render(0.016); (window as any).ready = true;
