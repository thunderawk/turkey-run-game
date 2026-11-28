// Gobble Getaway — the turkey. One job: move, sprint, take hits, and know when it
// is hidden behind cover. It never decides what the farmer does.
import { TURKEY, WORLD } from './config.js';

export class Turkey {
  constructor(start) {
    this.x = start.x;
    this.y = start.y;
    this.radius = TURKEY.radius;
    this.vx = 0;
    this.vy = 0;
    this.stamina = TURKEY.staminaMax;
    this.sprinting = false;
    this.facing = 1;
    this.stepPhase = 0;
    this.invulnerableUntil = 0;
    this.now = 0;
    this.hidden = false;
    this.alive = true;
  }

  get invulnerable() {
    return this.now < this.invulnerableUntil;
  }

  /** Move with the input vector; sprint only while stamina allows. */
  update(dt, input, obstacles, now) {
    if (!this.alive) return;
    this.now = now;
    const move = input.moveVector();
    const wantSprint = input.sprinting && (move.x !== 0 || move.y !== 0)
      && this.stamina > TURKEY.staminaMinSprint;
    this.sprinting = wantSprint;
    const speed = wantSprint ? TURKEY.sprintSpeed : TURKEY.walkSpeed;
    this.vx = move.x * speed;
    this.vy = move.y * speed;

    if (wantSprint) {
      this.stamina = Math.max(0, this.stamina - TURKEY.staminaDrain * dt);
    } else {
      this.stamina = Math.min(TURKEY.staminaMax, this.stamina + TURKEY.staminaRegen * dt);
    }

    this.x = this.moveAxis(this.x, this.vx * dt, true, obstacles);
    this.y = this.moveAxis(this.y, this.vy * dt, false, obstacles);
    this.x = Math.max(this.radius + 8, Math.min(WORLD.width - this.radius - 8, this.x));
    this.y = Math.max(this.radius + 48, Math.min(WORLD.height - this.radius - 8, this.y));

    if (this.vx !== 0) this.facing = this.vx > 0 ? 1 : -1;
    if (move.x !== 0 || move.y !== 0) this.stepPhase += dt * (wantSprint ? 13 : 9);
  }

  /** Slide along one axis, stopping at solid rectangles. */
  moveAxis(value, delta, isX, obstacles) {
    let next = value + delta;
    for (const obstacle of obstacles) {
      if (!obstacle.solid) continue;
      if (isX) {
        if (next + this.radius > obstacle.x && next - this.radius < obstacle.x + obstacle.w
          && this.y + this.radius > obstacle.y && this.y - this.radius < obstacle.y + obstacle.h) {
          next = delta > 0 ? obstacle.x - this.radius : obstacle.x + obstacle.w + this.radius;
        }
      } else if (next + this.radius > obstacle.y && next - this.radius < obstacle.y + obstacle.h
        && this.x + this.radius > obstacle.x && this.x - this.radius < obstacle.x + obstacle.w) {
        next = delta > 0 ? obstacle.y - this.radius : obstacle.y + obstacle.h + this.radius;
      }
    }
    return next;
  }

  /** A hit costs a life, knocks the turkey away, and grants brief invulnerability. */
  takeHit(fromX, fromY, now) {
    if (this.invulnerable || !this.alive) return false;
    this.invulnerableUntil = now + TURKEY.invulnerableSeconds;
    const dx = this.x - fromX;
    const dy = this.y - fromY;
    const len = Math.hypot(dx, dy) || 1;
    this.x += (dx / len) * TURKEY.knockback * 0.35;
    this.y += (dy / len) * TURKEY.knockback * 0.35;
    this.x = Math.max(this.radius + 8, Math.min(WORLD.width - this.radius - 8, this.x));
    this.y = Math.max(this.radius + 48, Math.min(WORLD.height - this.radius - 8, this.y));
    return true;
  }
}
