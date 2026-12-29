import * as THREE from 'three';

const STEP = 1 / 60;
const v = () => new THREE.Vector3(), q = () => new THREE.Quaternion();
const _d = v(), _r = v(), _n = v(), _p = v(), _h = v(), _c = v(), _pq = q(), _bq = q(), _rq = q(), _iq = q();

/** Spring-driven cape bones. Tips are simulated in world space, so running and turning make the cape trail behind. */
export class Cape {
  /** @param {THREE.Object3D} root hero model  @param {object} cfg CONFIG.cape */
  constructor(root, cfg) {
    this.cfg = cfg; this.cosMax = Math.cos(cfg.maxBend); this.time = 0; this.acc = 0; this.ready = false; this.at = v(); this.vel = v(); this.off = v();
    const get = (n) => root.getObjectByName(n);
    this.chains = ['r', 'm', 'l'].map((s) => [1, 2, 3].map((i) => {
      const bone = get(`cape_${s}_${i}`), next = get(`cape_${s}_${i + 1}`);
      const axis = next ? next.position.clone() : new THREE.Vector3(0, 0.15, 0);
      const len = axis.length(); axis.normalize();
      return { bone, rest: bone.quaternion.clone(), axis, len, tip: v(), prev: v(), head: v(), reach: [] };
    }));
    this.colliders = [['spine_02', 0.165], ['spine_01', 0.165], ['pelvis', 0.175], ['thigh_l', 0.14], ['thigh_r', 0.14]].map(([n, r]) => ({ bone: get(n), r, p: v() }));
  }
  /** Forget motion, for example after a teleport. */
  reset() { this.ready = false; }
  /**
   * Call after the animation mixer and after moving the hero. The cloth advances in fixed steps, and each step sees the
   * body where it was at that moment, so the cape hangs the same at any frame rate. Only directions reach the bones.
   */
  update(dt) {
    const root = this.chains[0][0].bone.parent; root.getWorldPosition(_p);
    if (this.ready && dt > 0) this.vel.copy(_p).sub(this.at).divideScalar(dt); else this.vel.set(0, 0, 0);
    this.at.copy(_p);
    const due = this.acc + dt; this.acc = Math.min(due, STEP * 4);
    if (this.ready && due > this.acc) for (const c of this.chains) for (const j of c) for (const p of [j.tip, j.prev, j.head]) p.addScaledVector(this.vel, due - this.acc); // a long frame: carry the cloth over the time left out
    for (const c of this.colliders) c.bone.getWorldPosition(c.p);
    let n = Math.floor(this.acc / STEP + 1e-6); this.acc = Math.max(0, this.acc - n * STEP);
    if (!this.ready) n = 1;
    if (n === 0) { this.off.copy(this.vel).multiplyScalar(-this.acc); this.solve(false); return; }
    while (n-- > 0) { this.time += STEP; this.off.copy(this.vel).multiplyScalar(-(this.acc + n * STEP)); this.solve(true); }
    this.ready = true;
  }
  solve(advance) {
    const { drag, friction, stiffness, gravity, wind } = this.cfg, t = this.time;
    this.chains.forEach((chain, ci) => {
      chain[0].bone.parent.getWorldQuaternion(_pq); _h.copy(chain[0].bone.position); chain[0].bone.parent.localToWorld(_h); _h.add(this.off);
      chain.forEach((j, i) => {
        if (i > 0) { _d.copy(j.bone.position).applyQuaternion(_pq); _h.add(_d); }
        _bq.copy(_pq).multiply(j.rest); _r.copy(j.axis).applyQuaternion(_bq);
        if (!this.ready) { // colliders may not reach further than the cape hangs at rest
          j.tip.copy(_h).addScaledVector(_r, j.len); j.prev.copy(j.tip); j.head.copy(_h); j.reach = this.colliders.map((c) => Math.min(c.r, j.tip.distanceTo(_c.copy(c.p).add(this.off)) * 0.97));
        }
        if (advance) {
          // air slows the cloth against the world; friction slows its swing against the body
          _n.copy(j.tip).sub(j.prev); _d.copy(_h).sub(j.head); j.head.copy(_h);
          _n.multiplyScalar(1 - drag - friction).addScaledVector(_d, friction).add(j.tip);
          _n.addScaledVector(_r, stiffness * STEP); _n.y -= gravity * STEP * STEP;
          const gust = wind * STEP * STEP * (1 + i * 0.6); _n.x += gust * Math.sin(t * 1.7 + ci * 1.1 + i * 0.7); _n.z += gust * Math.sin(t * 2.3 + ci * 0.6);
          _n.sub(_h).setLength(j.len).add(_h);
          _p.copy(_n);
          this.colliders.forEach((c, k) => { _d.copy(_n).sub(c.p).sub(this.off); const l = _d.length(), r = j.reach[k]; if (l < r && l > 1e-5) _n.addScaledVector(_d, r / l - 1); });
          _d.copy(_n).sub(_h).normalize(); const cos = _d.dot(_r); // never bend further than maxBend from the hanging pose
          if (cos < this.cosMax) { _d.addScaledVector(_r, -cos).normalize().multiplyScalar(Math.sqrt(1 - this.cosMax ** 2)).addScaledVector(_r, this.cosMax); }
          _n.copy(_h).addScaledVector(_d, j.len);
          j.prev.copy(j.tip).add(_n).sub(_p); j.tip.copy(_n); // corrections move both points, so they add no speed
        }
        else { _p.copy(j.tip).sub(_h).setLength(j.len).add(_h); _d.copy(_p).sub(j.tip); j.tip.add(_d); j.prev.add(_d); } // between steps: follow the body, keep the speed
        _d.copy(j.tip).sub(_h).normalize(); _rq.setFromUnitVectors(_r, _d).multiply(_bq);
        j.bone.quaternion.copy(_iq.copy(_pq).invert().multiply(_rq)); _pq.copy(_rq);
      });
    });
  }
}
