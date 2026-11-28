// Gobble Getaway — the world: one job, hold the whole run and step it forward.
// Stages, obstacles, corn, knives, oven bursts, lives, score, and the rules that
// turn a run into CAUGHT or ESCAPED. Rendering and input live elsewhere.
import { FARMER, KNIFE, LIVES_START, OVEN, SCORE, WORLD } from './config.js';
import { buildStages } from './levels.js';
import { Turkey } from './turkey.js';
import { Farmer } from './farmer.js';

export const RUN_STATE = { TITLE: 'title', PLAY: 'play', ESCAPED: 'escaped', CAUGHT: 'caught' };

/** Which obstacles are solid, and which block the farmer's line of sight. */
function decorateObstacle(obstacle) {
  const blocksSight = ['hay', 'table', 'counter', 'oven', 'crate', 'tree', 'trough', 'fence'].includes(obstacle.kind);
  return { ...obstacle, solid: obstacle.kind !== 'pumpkin', blocksSight };
}

export class World {
  constructor(seed, sound) {
    this.seed = seed;
    this.sound = sound;
    this.stages = buildStages(seed);
    this.obstacles = this.stages.flatMap((stage) => stage.obstacles.map(decorateObstacle));
    this.ovens = this.stages.flatMap((stage) => stage.ovens ?? []);
    this.corn = this.stages.flatMap((stage) => stage.corn);
    this.turkey = new Turkey(this.stages[0].turkeyStart);
    this.farmer = new Farmer(this.stages[0].farmerStart, this.stages[0].waypoints);
    this.stageIndex = 0;
    this.knives = [];
    this.particles = [];
    this.leaves = [];
    for (let i = 0; i < 40; i += 1) {
      this.leaves.push({
        x: Math.random() * WORLD.width,
        y: Math.random() * WORLD.height,
        size: 5 + Math.random() * 7,
        speed: 12 + Math.random() * 20,
        sway: Math.random() * Math.PI * 2,
        color: ['#e07b39', '#c94f2e', '#e8b23a'][i % 3],
      });
    }
    this.state = RUN_STATE.TITLE;
    this.lives = LIVES_START;
    this.score = 0;
    this.bestDistance = 0;
    this.cornEaten = 0;
    this.time = 0;
    this.now = 0;
    this.ovenTimer = OVEN.burstEverySeconds;
    this.ovenBurst = null;
    this.spottedFlash = 0;
    this.hurtFlash = 0;
    this.message = null;
    this.messageUntil = 0;
    this.escapedAt = null;
    this.caughtAt = null;
    this.events = [];
  }

  get stage() {
    return this.stages[this.stageIndex];
  }

  get distanceMeters() {
    return Math.max(0, Math.floor((this.bestDistance - 120) / 50));
  }

  throwCooldown() {
    return this.stageIndex >= 2 ? FARMER.throwCooldownKitchen : FARMER.throwCooldown;
  }

  // --- Events the farmer and the world raise; main.js turns them into sound. ---
  onSpotted() {
    this.spottedFlash = this.now + 0.9;
    this.events.push('spotted');
  }

  onWindup() {
    this.events.push('windup');
  }

  onCaught() {
    this.events.push('caught-sting');
  }

  throwKnife(fromX, fromY, target) {
    const dx = target.x - fromX;
    const dy = target.y - fromY;
    const len = Math.hypot(dx, dy) || 1;
    this.knives.push({
      x: fromX,
      y: fromY,
      vx: (dx / len) * KNIFE.speed,
      vy: (dy / len) * KNIFE.speed,
      angle: Math.atan2(dy, dx),
      life: KNIFE.lifeSeconds,
    });
    this.events.push('knife');
  }

  startRun() {
    this.state = RUN_STATE.PLAY;
    this.events.push('gobble');
  }

  restart() {
    const fresh = new World(this.seed, this.sound);
    Object.assign(this, fresh);
    this.state = RUN_STATE.PLAY;
    this.events.push('gobble');
  }

  showMessage(text, seconds) {
    this.message = text;
    this.messageUntil = this.now + seconds;
  }

  loseLife(fromX, fromY) {
    if (!this.turkey.takeHit(fromX, fromY, this.now)) return;
    this.lives -= 1;
    this.hurtFlash = this.now + 0.35;
    this.burstFeathers(this.turkey.x, this.turkey.y);
    this.events.push('hurt');
    if (this.lives <= 0) {
      this.turkey.alive = false;
      this.state = RUN_STATE.CAUGHT;
      this.caughtAt = this.now;
      this.events.push('caught');
    }
  }

  burstFeathers(x, y) {
    for (let i = 0; i < 14; i += 1) {
      const angle = (i / 14) * Math.PI * 2;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * (60 + Math.random() * 120),
        vy: Math.sin(angle) * (60 + Math.random() * 120),
        life: 0.7, maxLife: 0.7, size: 5, color: '#8a5a2e', kind: 'feather',
      });
    }
  }

  burstSparkle(x, y, golden) {
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * Math.PI * 2;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * 70,
        vy: Math.sin(angle) * 70,
        life: 0.4, maxLife: 0.4, size: 4, color: golden ? '#f2c14e' : '#e8b23a', kind: 'spark',
      });
    }
  }

  /** Ambient motion for the title and end screens: leaves drift, the clock runs. */
  updateAmbient(dt) {
    this.now += dt;
    this.updateLeaves(dt);
  }

  /** Hidden means the farmer cannot see the turkey and cover is close by. */
  updateHidden() {
    const turkey = this.turkey;
    if (this.farmer.canSee(turkey, this)) {
      turkey.hidden = false;
      return;
    }
    turkey.hidden = this.obstacles.some((obstacle) => obstacle.blocksSight
      && turkey.x > obstacle.x - 70 && turkey.x < obstacle.x + obstacle.w + 70
      && turkey.y > obstacle.y - 70 && turkey.y < obstacle.y + obstacle.h + 70);
  }

  update(dt, input) {
    if (this.state !== RUN_STATE.PLAY) return;
    this.time += dt;
    this.now += dt;

    // Stage changes as the turkey runs right; the farmer keeps up, re-spawned ahead.
    const nextStage = this.stageIndex + 1;
    if (nextStage < this.stages.length && this.turkey.x >= this.stages[nextStage].stage.from) {
      this.stageIndex = nextStage;
      this.score += SCORE.stageBonus;
      this.showMessage(`${this.stage.stage.name} — the farmer is faster here!`, 2.2);
      this.events.push('stage');
      const farmerStart = this.stage.farmerStart;
      this.farmer = new Farmer(farmerStart, this.stage.waypoints);
    }

    this.turkey.update(dt, input, this.obstacles, this.now);
    this.bestDistance = Math.max(this.bestDistance, this.turkey.x);
    this.farmer.update(dt, this, this.now);
    this.updateHidden();

    // The farmer grabs the turkey on contact.
    if (this.turkey.alive && !this.turkey.invulnerable
      && this.farmer.distanceTo(this.turkey) < FARMER.catchRadius + 4) {
      this.loseLife(this.farmer.x, this.farmer.y);
      if (this.turkey.alive) this.farmer.catchTurkey(this, this.now);
    }

    this.updateKnives(dt);
    this.updateCorn();
    this.updateOvens(dt);
    this.updateParticles(dt);
    this.updateLeaves(dt);

    // The forest gate: reach it and the turkey is free.
    const gate = WORLD.gate;
    if (this.turkey.alive && this.turkey.x + this.turkey.radius > gate.x
      && this.turkey.y > gate.y - gate.height / 2 && this.turkey.y < gate.y + gate.height / 2) {
      this.escape();
    }
  }

  updateKnives(dt) {
    for (const knife of this.knives) {
      knife.x += knife.vx * dt;
      knife.y += knife.vy * dt;
      knife.life -= dt;
      if (this.turkey.alive && !this.turkey.invulnerable
        && Math.hypot(knife.x - this.turkey.x, knife.y - this.turkey.y) < this.turkey.radius + 10) {
        knife.life = 0;
        this.loseLife(knife.x - knife.vx * 0.1, knife.y - knife.vy * 0.1);
      }
      for (const obstacle of this.obstacles) {
        if (!obstacle.solid) continue;
        if (knife.x > obstacle.x && knife.x < obstacle.x + obstacle.w
          && knife.y > obstacle.y && knife.y < obstacle.y + obstacle.h) {
          knife.life = 0;
          this.events.push('clatter');
        }
      }
    }
    this.knives = this.knives.filter((knife) => knife.life > 0
      && knife.x > -50 && knife.x < WORLD.width + 50 && knife.y > -50 && knife.y < WORLD.height + 50);
  }

  updateCorn() {
    for (const cob of this.corn) {
      if (cob.taken || !this.turkey.alive) continue;
      if (Math.hypot(cob.x - this.turkey.x, cob.y - this.turkey.y) < this.turkey.radius + cob.radius + 6) {
        cob.taken = true;
        this.cornEaten += 1;
        this.score += cob.golden ? SCORE.goldenCorn : SCORE.corn;
        this.burstSparkle(cob.x, cob.y, cob.golden);
        this.events.push(cob.golden ? 'golden' : 'pickup');
      }
    }
  }

  updateOvens(dt) {
    if (this.stageIndex < 2) return;
    this.ovenTimer -= dt;
    if (this.ovenTimer <= 0) {
      // Pick an oven, telegraph the burst, then flame.
      const oven = this.ovens[Math.floor(Math.random() * this.ovens.length)];
      this.ovenBurst = { oven, telegraphUntil: this.now + OVEN.telegraphSeconds, flameUntil: this.now + OVEN.telegraphSeconds + OVEN.flameSeconds };
      this.ovenTimer = OVEN.burstEverySeconds + Math.random() * 1.5;
      this.events.push('sizzle');
    }
    if (this.ovenBurst) {
      const burst = this.ovenBurst;
      if (this.now >= burst.flameUntil) {
        this.ovenBurst = null;
      } else if (this.now >= burst.telegraphUntil && this.turkey.alive && !this.turkey.invulnerable) {
        const hot = burst.oven.hot;
        if (this.turkey.x > hot.x && this.turkey.x < hot.x + hot.w
          && this.turkey.y > hot.y && this.turkey.y < hot.y + hot.h) {
          this.loseLife(burst.oven.x + burst.oven.w / 2, burst.oven.y + burst.oven.h / 2);
        }
      }
    }
    // Standing on a hot zone hurts even between bursts.
    if (this.turkey.alive && !this.turkey.invulnerable) {
      for (const oven of this.ovens) {
        const hot = oven.hot;
        if (this.turkey.x > hot.x && this.turkey.x < hot.x + hot.w
          && this.turkey.y > hot.y && this.turkey.y < hot.y + hot.h) {
          this.loseLife(oven.x + oven.w / 2, oven.y + oven.h / 2);
        }
      }
    }
  }

  updateParticles(dt) {
    for (const particle of this.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vx *= 0.94;
      particle.vy *= 0.94;
      particle.life -= dt;
    }
    this.particles = this.particles.filter((particle) => particle.life > 0);
  }

  updateLeaves(dt) {
    for (const leaf of this.leaves) {
      leaf.x += (leaf.speed + Math.sin(this.now * 0.7 + leaf.sway) * 14) * dt;
      leaf.y += leaf.speed * 0.55 * dt;
      if (leaf.x > WORLD.width + 20) leaf.x = -20;
      if (leaf.y > WORLD.height + 20) leaf.y = -20;
    }
  }

  escape() {
    this.state = RUN_STATE.ESCAPED;
    this.escapedAt = this.now;
    const timeBonus = Math.max(0, SCORE.escapeBase - Math.floor(this.time) * SCORE.escapePerSecond);
    this.score += timeBonus;
    this.events.push('escaped');
  }

  /** Score shown on the end screen, broken down for the player. */
  scoreBreakdown() {
    const timeBonus = this.state === RUN_STATE.ESCAPED
      ? Math.max(0, SCORE.escapeBase - Math.floor(this.time) * SCORE.escapePerSecond)
      : 0;
    return {
      distance: this.distanceMeters,
      corn: this.cornEaten,
      stageBonus: this.stageIndex * SCORE.stageBonus,
      timeBonus,
      total: this.score,
    };
  }
}
