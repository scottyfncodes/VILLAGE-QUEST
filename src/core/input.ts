/** Keyboard, mouse, touch and gamepad folded into one set of intentions. */
export type Act = 'jump' | 'ability' | 'interact' | 'dive' | 'journal' | 'pause' | 'next' | 'h1' | 'h2' | 'h3' | 'h4' | 'skip';
const KEYS: Record<string, Act> = { Space: 'jump', KeyF: 'ability', ShiftLeft: 'ability', KeyC: 'dive', KeyX: 'dive', KeyE: 'interact', Enter: 'interact', KeyJ: 'journal', Tab: 'next', KeyQ: 'next', Escape: 'pause', KeyP: 'pause', Digit1: 'h1', Digit2: 'h2', Digit3: 'h3', Digit4: 'h4' };
export class Input {
  mx = 0; my = 0; camX = 0; camY = 0; zoom = 0; touch = matchMedia('(pointer: coarse)').matches; private keys = new Set<string>(); private down = new Set<Act>(); private pressed = new Set<Act>(); stick = { id: -1, x0: 0, y0: 0, x: 0, y: 0 }; look = { id: -1, x: 0, y: 0 }; enabled = true; private gp: boolean[] = []; onMode?: (touch: boolean) => void; sens = 1; invert = false; /** A menu is open: leave the keyboard to it. */ menu = false;
  constructor(private el: HTMLElement) {
    addEventListener('keydown', (e) => { if (this.menu || (e.target as HTMLElement)?.tagName === 'INPUT') return; const a = KEYS[e.code]; if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault(); if (e.repeat) return; this.keys.add(e.code); if (this.touch) this.setMode(false); if (a) this.press(a); });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); const a = KEYS[e.code]; if (a) this.release(a); }); addEventListener('blur', () => this.letGo());
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'mouse') { this.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; try { el.setPointerCapture(e.pointerId); } catch { /* synthetic pointers */ } return; } this.setMode(true); if (e.clientX < innerWidth * 0.42 && this.stick.id < 0) this.stick = { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: 0, y: 0 }; else if (this.look.id < 0) this.look = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
    el.addEventListener('pointermove', (e) => { if (e.pointerId === this.stick.id) { const R = 52; let x = (e.clientX - this.stick.x0) / R, y = (e.clientY - this.stick.y0) / R; const l = Math.hypot(x, y); if (l > 1) { this.stick.x0 = e.clientX - (x / l) * R; this.stick.y0 = e.clientY - (y / l) * R; x /= l; y /= l; } this.stick.x = x; this.stick.y = y; } else if (e.pointerId === this.look.id) { const k = (e.pointerType === 'mouse' ? 0.0052 : 0.0078) * this.sens; this.camX -= (e.clientX - this.look.x) * k; this.camY += (e.clientY - this.look.y) * k * 0.8 * (this.invert ? -1 : 1); this.look.x = e.clientX; this.look.y = e.clientY; } });
    const up = (e: PointerEvent) => { if (e.pointerId === this.stick.id) this.stick = { id: -1, x0: 0, y0: 0, x: 0, y: 0 }; if (e.pointerId === this.look.id) this.look.id = -1; }; addEventListener('pointerup', up); addEventListener('pointercancel', up); el.addEventListener('wheel', (e) => { this.zoom += Math.sign(e.deltaY) * 0.6; }, { passive: true });
  }
  private setMode(t: boolean) { if (this.touch !== t) { this.touch = t; this.onMode?.(t); } }
  /** Nothing is held any more: the window lost focus, or the world changed under your thumbs. */
  letGo() { this.keys.clear(); this.down.clear(); this.stick.id = -1; this.stick.x = this.stick.y = 0; }
  press(a: Act) { this.pressed.add(a); this.down.add(a); } release(a: Act) { this.down.delete(a); }
  hit(a: Act) { return this.enabled && this.pressed.has(a); } raw(a: Act) { return this.pressed.has(a); } held(a: Act) { return this.enabled && this.down.has(a); } consume(a: Act) { this.pressed.delete(a); }
  poll(dt: number) {
    const k = this.keys, on = (...c: string[]) => c.some((x) => k.has(x)); let x = (on('KeyD', 'ArrowRight') ? 1 : 0) - (on('KeyA', 'ArrowLeft') ? 1 : 0), y = (on('KeyS', 'ArrowDown') ? 1 : 0) - (on('KeyW', 'ArrowUp') ? 1 : 0); if (this.stick.id >= 0) { const l = Math.hypot(this.stick.x, this.stick.y); if (l > 0.12) { x = this.stick.x; y = this.stick.y; } }
    const g = navigator.getGamepads?.()[0]; if (g) { const dz = (q: number) => (Math.abs(q) < 0.16 ? 0 : q); if (dz(g.axes[0]) || dz(g.axes[1])) { x = dz(g.axes[0]); y = dz(g.axes[1]); } this.camX -= dz(g.axes[2] ?? 0) * dt * 2.6; this.camY += dz(g.axes[3] ?? 0) * dt * 1.8; const map: Act[] = ['jump', 'pause', 'interact', 'ability', 'next', 'next', 'dive', 'ability', 'journal', 'pause']; g.buttons.forEach((b, i) => { const was = this.gp[i]; if (b.pressed && !was && map[i]) this.press(map[i]); if (!b.pressed && was && map[i]) this.release(map[i]); this.gp[i] = b.pressed; }); }
    const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } this.mx = this.enabled ? x : 0; this.my = this.enabled ? y : 0;
  }
  end() { this.pressed.clear(); this.camX = this.camY = this.zoom = 0; }
}
