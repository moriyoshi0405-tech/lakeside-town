/** Remembers the last dry place the hero stood, and brings them back after a fall into the water. */
export class SafeSpot {
  constructor(body) { this.p = [body.x, body.y, body.z]; this.t = 0; }
  /** @param {number} drown height below which the hero is in the water @returns {boolean} true when the hero was brought back */
  update(body, dt, drown) {
    if (body.y < drown) { [body.x, body.y, body.z] = this.p; body.vx = body.vy = body.vz = 0; body.grounded = true; this.t = 0; return true; }
    this.t = body.grounded ? this.t + dt : 0; if (this.t > 0.6) { this.next ??= this.p; this.p = this.next; this.next = [body.x, body.y, body.z]; this.t = 0; } // one step behind, so never the very edge
    return false;
  }
}
