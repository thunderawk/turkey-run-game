// Gobble Getaway — screenshot scenes behind ?shot=title|play|near|end.
// Each scene plays the real rules forward from a fresh world for a fixed number
// of steps, steered by a simple autopilot, so the frame is what a short game
// really looks like — and the same seed always gives the same frame.
import { FARMER_STATE } from './farmer.js';
import { mulberry32 } from './levels.js';
import { RUN_STATE } from './world.js';

const STEP = 1 / 60;
const PLAY_SECONDS = 12;
const NEAR_SECONDS = 90;
const END_SECONDS = 300;

/** The autopilot's input: a move vector and a sprint flag, recomputed each step. */
class AutoInput {
  constructor() {
    this.vector = { x: 0, y: 0 };
    this.wantSprint = false;
  }

  moveVector() {
    return this.vector;
  }

  get sprinting() {
    return this.wantSprint;
  }

  get sprint() {
    return this.wantSprint;
  }
}

/** True when a circle at (x, y) would overlap a solid obstacle. */
function collides(x, y, radius, obstacles) {
  for (const obstacle of obstacles) {
    if (!obstacle.solid) continue;
    if (x + radius > obstacle.x && x - radius < obstacle.x + obstacle.w
      && y + radius > obstacle.y && y - radius < obstacle.y + obstacle.h) return true;
  }
  return false;
}

/**
 * Pick a step direction: the desired one when it is free, else the free
 * compass direction closest to it — so the turkey slides around hay bales
 * and fences instead of getting wedged against them.
 */
function pickDirection(world, desired) {
  const turkey = world.turkey;
  const probe = 14;
  const directions = [
    desired,
    { x: desired.x, y: 0 },
    { x: 0, y: desired.y },
    { x: 1, y: 0 },
    { x: 1, y: 1 },
    { x: 1, y: -1 },
    { x: 0, y: 1 },
    { x: 0, y: -1 },
    { x: -1, y: 0 },
    { x: -1, y: 1 },
    { x: -1, y: -1 },
  ];
  let best = null;
  let bestScore = -Infinity;
  for (const direction of directions) {
    const len = Math.hypot(direction.x, direction.y);
    if (len === 0) continue;
    const nx = direction.x / len;
    const ny = direction.y / len;
    const px = turkey.x + nx * probe;
    const py = turkey.y + ny * probe;
    if (collides(px, py, turkey.radius, world.obstacles)) continue;
    const score = nx * desired.x + ny * desired.y;
    if (score > bestScore) {
      bestScore = score;
      best = { x: nx, y: ny };
    }
  }
  return best ?? { x: 0, y: 0 };
}

/** Steer the turkey: run right, grab nearby corn, flee the farmer, dodge knives. */
function steer(world, careful) {
  const turkey = world.turkey;
  const farmer = world.farmer;
  let x = 0.7;
  let y = 0;
  let sprint = false;

  // Flee the farmer when he is close; sprint when he is very close.
  const farmerDistance = farmer.distanceTo(turkey);
  if (farmerDistance < 260) {
    const away = 260 - farmerDistance;
    x += ((turkey.x - farmer.x) / (farmerDistance || 1)) * (away / 60);
    y += ((turkey.y - farmer.y) / (farmerDistance || 1)) * (away / 60);
    if (farmerDistance < 180) sprint = true;
  }
  if (!careful) {
    // The careless pilot ignores the farmer and dawdles at the corn.
    x = 0.5;
    y = 0;
    sprint = false;
  }

  // Nearest corn ahead is worth a detour.
  let bestCorn = null;
  let bestScore = Infinity;
  for (const cob of world.corn) {
    if (cob.taken) continue;
    const dx = cob.x - turkey.x;
    const dy = cob.y - turkey.y;
    const distance = Math.hypot(dx, dy);
    if (distance > 320 || dx < -60) continue;
    const score = distance - (cob.golden ? 80 : 0);
    if (score < bestScore) {
      bestScore = score;
      bestCorn = cob;
    }
  }
  if (bestCorn) {
    x += ((bestCorn.x - turkey.x) / (bestScore || 1)) * 0.6;
    y += ((bestCorn.y - turkey.y) / (bestScore || 1)) * 0.6;
  }

  // Sidestep a knife flying at the turkey.
  for (const knife of world.knives) {
    const relX = turkey.x - knife.x;
    const relY = turkey.y - knife.y;
    const closing = relX * knife.vx + relY * knife.vy;
    const distance = Math.hypot(relX, relY);
    if (closing > 0 && distance < 220) {
      const perp = knife.vx !== 0 ? -Math.sign(knife.vx) : 1;
      y += perp * 1.2;
    }
  }

  // Keep out of the oven hot zones.
  for (const oven of world.ovens) {
    const hot = oven.hot;
    const nearX = turkey.x > hot.x - 130 && turkey.x < hot.x + hot.w + 130;
    const nearY = turkey.y > hot.y - 130 && turkey.y < hot.y + hot.h + 130;
    if (nearX && nearY) {
      y += turkey.y < hot.y + hot.h / 2 ? -1.1 : 1.1;
    }
  }

  const len = Math.hypot(x, y) || 1;
  const desired = { x: x / len, y: y / len };
  return { vector: pickDirection(world, desired), sprint };
}

/** Run the world forward with the autopilot for `seconds` of game time. */
function simulate(world, seconds, careful) {
  const input = new AutoInput();
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state !== RUN_STATE.PLAY) break;
    const steerResult = steer(world, careful);
    input.vector = steerResult.vector;
    input.wantSprint = steerResult.sprint && world.turkey.stamina > 12;
    world.update(STEP, input);
  }
  return input;
}

function playScene(world) {
  world.startRun();
  const input = new AutoInput();
  const steps = Math.floor(PLAY_SECONDS * 2 / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state !== RUN_STATE.PLAY) break;
    const steerResult = steer(world, true);
    input.vector = steerResult.vector;
    input.wantSprint = steerResult.sprint && world.turkey.stamina > 12;
    world.update(STEP, input);
    // Stop at the first proper chase: farmer on the turkey's tail, all lives
    // intact, so the frame shows a run in play rather than a caught moment.
    const farmer = world.farmer;
    if (world.time > 4 && world.turkey.alive && world.lives === 3
      && (farmer.state === FARMER_STATE.CHASE || farmer.state === FARMER_STATE.CORNER)
      && farmer.distanceTo(world.turkey) < 280) {
      return;
    }
  }
}

function nearScene(world) {
  world.startRun();
  const input = new AutoInput();
  const steps = Math.floor(NEAR_SECONDS / STEP);
  for (let i = 0; i < steps; i += 1) {
    if (world.state !== RUN_STATE.PLAY) break;
    const steerResult = steer(world, false);
    input.vector = steerResult.vector;
    input.wantSprint = false;
    world.update(STEP, input);
    // Capture the first moment the farmer is right behind the turkey.
    const farmer = world.farmer;
    if (world.turkey.alive && farmer.distanceTo(world.turkey) < 120
      && (farmer.state === FARMER_STATE.CHASE || farmer.state === FARMER_STATE.CORNER)) {
      world.spottedFlash = world.now + 0.9;
      return;
    }
  }
  // Fallback: put the farmer on the turkey's heels for the frame.
  const farmer = world.farmer;
  farmer.x = world.turkey.x - 95;
  farmer.y = world.turkey.y + 25;
  farmer.state = FARMER_STATE.CHASE;
  world.spottedFlash = world.now + 0.9;
}

function endScene(world) {
  world.startRun();
  simulate(world, END_SECONDS, true);
  if (world.state !== RUN_STATE.ESCAPED) {
    // The pilot could not finish in time: walk the turkey to the gate and
    // let the real escape path run.
    world.turkey.x = 3290;
    world.turkey.y = 720;
    world.escape();
  }
}

function titleScene(world) {
  // A few seconds of ambient drift so the leaves have settled.
  for (let i = 0; i < 180; i += 1) world.updateAmbient(STEP);
}

/** Run one named scene on a fresh world. Returns the world to render. */
export function runShot(world, name) {
  if (name === 'title') titleScene(world);
  else if (name === 'play') playScene(world);
  else if (name === 'near') nearScene(world);
  else if (name === 'end') endScene(world);
  else titleScene(world);
  return world;
}

/** Seed the page's randomness so a shot is reproducible. */
export function seedRandom(seed) {
  Math.random = mulberry32(seed);
}
