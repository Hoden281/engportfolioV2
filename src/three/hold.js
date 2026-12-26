// The slide you get when you drag a model: it follows your hand part of the
// way, then springs home when you let go. Distances are in pixels.
const FAR = 70;
const give = (d) => FAR * Math.tanh(d / (FAR * 2.4));

export class Slide {
  x = 0; y = 0; vx = 0; vy = 0;

  // hand: { x, y } dragged so far, or null when let go. True while moving.
  step(dt, hand) {
    if (hand) {
      const ease = 1 - Math.exp(-20 * dt);
      this.x += (give(hand.x) - this.x) * ease;
      this.y += (give(hand.y) - this.y) * ease;
      this.vx = this.vy = 0;
      return true;
    }
    this.vx += (-130 * this.x - 13 * this.vx) * dt;
    this.vy += (-130 * this.y - 13 * this.vy) * dt;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (Math.hypot(this.x, this.y) + Math.hypot(this.vx, this.vy) * 0.1 > 0.1) return true;
    this.x = this.y = this.vx = this.vy = 0;
    return false;
  }
}
