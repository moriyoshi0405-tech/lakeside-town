/** Keyboard and mouse state; touch.js adds `stick`. Drag to look; click once to lock the pointer. */
export class Input {
  constructor(el) {
    this.keys = new Set(); this.dx = 0; this.dy = 0; this.wheel = 0; this.jump = false; this.walk = false; this.drag = false; this.el = el; this.stick = null; this.wire = false; this.pull = new Set();
    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.target.closest?.('input')) return; // typing a name is not walking
      if (e.code === 'Space' && e.target.closest?.('button')) return;
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
      if (!e.repeat) { if (e.code === 'Space') this.jump = true; if (e.code === 'KeyC') this.walk = !this.walk; if (e.code === 'KeyE') this.shoot('key'); }
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); if (e.code === 'KeyE') this.pull.delete('key'); });
    addEventListener('blur', () => { this.keys.clear(); this.pull.clear(); });
    el.addEventListener('mousedown', (e) => { if (e.button === 2) this.shoot('mouse'); }); addEventListener('mouseup', (e) => { if (e.button === 2) this.pull.delete('mouse'); }); // the right button; pointer events do not report a second button
    el.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' || e.button === 2) return; this.drag = true; if (document.pointerLockElement !== el) el.requestPointerLock?.()?.catch?.(() => {}); });
    addEventListener('pointerup', () => { this.drag = false; });
    addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; if (this.drag || document.pointerLockElement === el) { this.dx += e.movementX; this.dy += e.movementY; } });
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.wheel += Math.sign(e.deltaY) * Math.min(3, Math.abs(e.deltaY) / 40); }, { passive: false });
  }
  /** Shoot the wire and hold it until `by` ('key', 'mouse' or 'touch') is taken out of `pull`. */
  shoot(by) { this.wire = true; this.pull.add(by); }
  /** Movement on screen axes: x right, y forward. */
  axis() {
    const k = this.keys, on = (...c) => c.some((x) => k.has(x));
    return { x: +on('KeyD', 'ArrowRight') - +on('KeyA', 'ArrowLeft'), y: +on('KeyW', 'ArrowUp') - +on('KeyS', 'ArrowDown') };
  }
  get sprint() { return this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'); }
  /** Return per-frame deltas and clear them. */
  take() { const o = { dx: this.dx, dy: this.dy, wheel: this.wheel, jump: this.jump, wire: this.wire, pull: this.pull.size > 0 }; this.dx = this.dy = this.wheel = 0; this.jump = this.wire = false; return o; }
}
