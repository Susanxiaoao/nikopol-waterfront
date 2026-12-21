/** One automatic opening per visit. Leaving the outer radius rearms the stop. */
export class ProximityTrigger {
  private armed = true;
  private dwell = 0;
  private cooldown = 0;

  constructor(
    readonly radius: number,
    readonly exitRadius: number,
    readonly dwellSeconds: number,
    readonly cooldownSeconds: number,
  ) {
    if (exitRadius <= radius) throw new Error('Checkpoint exit radius must exceed its entry radius.');
  }

  reset(distance: number) {
    this.armed = distance > this.radius;
    this.dwell = 0;
    this.cooldown = 0;
  }

  consume() {
    this.armed = false;
    this.dwell = 0;
    this.cooldown = this.cooldownSeconds;
  }

  update(distance: number, dt: number, walking: boolean) {
    this.cooldown = Math.max(0, this.cooldown - dt);
    if (distance >= this.exitRadius && this.cooldown === 0) this.armed = true;
    if (!walking || !this.armed || distance > this.radius) {
      this.dwell = 0;
      return false;
    }
    this.dwell += dt;
    if (this.dwell < this.dwellSeconds) return false;
    this.consume();
    return true;
  }
}
