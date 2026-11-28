// Gobble Getaway — the farmer. One job: hunt the turkey.
// States: PATROL (walk the waypoints) → CHASE (sees the turkey, runs it down)
// → SEARCH (lost it, checks the last place it was seen) → CORNER (cuts the turkey
// off from the exit when it is pinned near a boundary). He throws carving knives
// while chasing, with a visible wind-up so a fair player can dodge.
import { FARMER, WORLD } from './config.js';

export const FARMER_STATE = { PATROL: 'patrol', CHASE: 'chase', SEARCH: 'search', CORNER: 'corner' };

export class Farmer {
  constructor(start, waypoints) {
    this.x = start.x;
    this.y = start.y;
    this.radius = FARMER.radius;
    this.state = FARMER_STATE.PATROL;
    this.waypoints = waypoints;
    this.waypointIndex = 0;
    this.lastSeen = null;
    this.searchUntil = 0;
    this.searchSpot = null;
    this.throwCooldownUntil = 0;
    this.windupUntil = 0;
    this.windupTarget = null;
    this.tauntUntil = 0;
    this.graceUntil = 0;
    this.facing = 1;
    this.stepPhase = 0;
    this.speed = 0;
  }

  get taunting() {
    return this.now < this.tauntUntil;
  }

  get windingUp() {
    return this.windupTarget !== null;
  }

  update(dt, world, now) {
    this.now = now;
    if (this.taunting) {
      this.speed = 0;
      return;
    }
    const turkey = world.turkey;
    const seesTurkey = turkey.alive && this.now >= this.graceUntil && this.canSee(turkey, world);
    if (seesTurkey) {
      this.lastSeen = { x: turkey.x, y: turkey.y };
      if (this.state !== FARMER_STATE.CHASE && this.state !== FARMER_STATE.CORNER) {
        world.onSpotted();
      }
      // Corner the turkey when it is pinned against a boundary: aim ahead of it,
      // between it and the exit, instead of straight at it.
      const pinned = turkey.x > WORLD.width - 420 || turkey.y < 160 || turkey.y > WORLD.height - 160;
      this.state = pinned ? FARMER_STATE.CORNER : FARMER_STATE.CHASE;
    } else if (this.state === FARMER_STATE.CHASE || this.state === FARMER_STATE.CORNER) {
      this.state = FARMER_STATE.SEARCH;
      this.searchUntil = now + FARMER.searchSeconds;
      this.searchSpot = this.lastSeen ? { ...this.lastSeen } : { x: this.x, y: this.y };
    } else if (this.state === FARMER_STATE.SEARCH && now > this.searchUntil) {
      this.state = FARMER_STATE.PATROL;
      this.searchSpot = null;
    }

    let target = null;
    let speed = FARMER.patrolSpeed;
    if (this.state === FARMER_STATE.PATROL) {
      target = this.waypoints[this.waypointIndex];
      if (this.reached(target, 30)) {
        this.waypointIndex = (this.waypointIndex + 1) % this.waypoints.length;
        target = this.waypoints[this.waypointIndex];
      }
    } else if (this.state === FARMER_STATE.SEARCH) {
      target = this.searchSpot;
      speed = FARMER.patrolSpeed * 1.35;
    } else if (this.state === FARMER_STATE.CHASE) {
      target = { x: turkey.x, y: turkey.y };
      speed = FARMER.chaseSpeed;
    } else if (this.state === FARMER_STATE.CORNER) {
      // Aim for the point between the turkey and the forest gate.
      target = {
        x: turkey.x + (WORLD.gate.x - turkey.x) * 0.35,
        y: turkey.y + (WORLD.gate.y - turkey.y) * 0.35,
      };
      speed = FARMER.cornerSpeed;
    }

    if (this.windingUp) {
      // Planted feet during the wind-up, then throw.
      this.speed = 0;
      if (now >= this.windupUntil) {
        world.throwKnife(this.x, this.y, this.windupTarget);
        this.windupTarget = null;
        this.throwCooldownUntil = now + world.throwCooldown();
      }
    } else if (target) {
      this.moveToward(target, speed, dt, world.obstacles);
      // Start a knife throw while chasing, in range, and off cooldown.
      // Never throw point-blank: a knife from arm's length cannot be dodged.
      if ((this.state === FARMER_STATE.CHASE || this.state === FARMER_STATE.CORNER)
        && now >= this.throwCooldownUntil
        && this.distanceTo(turkey) > 180
        && this.distanceTo(turkey) < FARMER.throwRange) {
        this.windupUntil = now + FARMER.windupSeconds;
        this.windupTarget = { x: turkey.x, y: turkey.y };
        world.onWindup();
      }
    }
  }

  moveToward(target, speed, dt, obstacles) {
    const dx = target.x - this.x;
    const dy = target.y - this.y;
    const len = Math.hypot(dx, dy);
    if (len < 1) {
      this.speed = 0;
      return;
    }
    this.speed = speed;
    const stepX = (dx / len) * speed * dt;
    const stepY = (dy / len) * speed * dt;
    this.x = this.moveAxis(this.x, stepX, true, obstacles);
    this.y = this.moveAxis(this.y, stepY, false, obstacles);
    if (dx !== 0) this.facing = dx > 0 ? 1 : -1;
    this.stepPhase += dt * 8;
  }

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

  reached(point, slack) {
    return Math.hypot(point.x - this.x, point.y - this.y) < slack;
  }

  distanceTo(other) {
    return Math.hypot(other.x - this.x, other.y - this.y);
  }

  /** Line of sight: in range, and no sight-blocking rectangle between us. */
  canSee(turkey, world) {
    if (this.distanceTo(turkey) > FARMER.sightRange) return false;
    for (const obstacle of world.obstacles) {
      if (!obstacle.blocksSight) continue;
      if (segmentHitsRect(this.x, this.y, turkey.x, turkey.y, obstacle)) return false;
    }
    return true;
  }

  /** Caught the turkey: grab, taunt, and step back so the run can continue. */
  catchTurkey(world, now) {
    this.tauntUntil = now + FARMER.tauntSeconds;
    // A short grace after a catch: he gloats instead of instantly re-chasing.
    this.graceUntil = now + FARMER.graceSeconds;
    this.state = FARMER_STATE.PATROL;
    this.windupTarget = null;
    world.onCaught();
  }
}

/** True when the segment from (x1,y1) to (x2,y2) crosses the rectangle. */
export function segmentHitsRect(x1, y1, x2, y2, rect) {
  // Sample the segment: obstacles are few and large, so 24 samples cannot tunnel.
  const steps = 24;
  for (let i = 1; i < steps; i += 1) {
    const t = i / steps;
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t;
    if (x > rect.x && x < rect.x + rect.w && y > rect.y && y < rect.y + rect.h) return true;
  }
  return false;
}
