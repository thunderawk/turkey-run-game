// Gobble Getaway — the entry point. One job: wire input, world, renderer and
// sound together, run the frame loop, and turn world events into sounds.
// With ?shot=title|play|near|end it renders one deterministic scene instead,
// so screenshots are real frames of the real game.
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { Renderer } from './render.js';
import { runShot, seedRandom } from './shots.js';
import { RUN_STATE, World } from './world.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') ?? 7) || 7;
const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');

if (shotName) seedRandom(seed);

const sound = new SoundBank();
const world = new World(seed, sound);
window.__world = world;
const input = new Input(canvas);
const renderer = new Renderer(canvas);
let paused = false;
let lastTime = performance.now();

/** Drain the world's event queue into sounds. */
function playEvents() {
  for (const event of world.events) {
    if (event === 'gobble') sound.gobble();
    else if (event === 'pickup') sound.pickup(false);
    else if (event === 'golden') sound.pickup(true);
    else if (event === 'spotted') sound.alert();
    else if (event === 'windup') sound.knifeThrow();
    else if (event === 'knife') sound.knifeThrow();
    else if (event === 'clatter') sound.knifeClatter();
    else if (event === 'hurt') sound.hurt();
    else if (event === 'sizzle') sound.sizzle();
    else if (event === 'stage') sound.stageClear();
    else if (event === 'escaped') sound.escaped();
    else if (event === 'caught') sound.caught();
    else if (event === 'caught-sting') sound.alert();
  }
  world.events.length = 0;
}

/** Keep the screen-reader status line in step with the run. */
function announce() {
  const state = world.state;
  let message = 'Gobble Getaway. Press Enter to start.';
  if (state === RUN_STATE.PLAY) {
    message = `Playing. Score ${world.score}, ${world.distanceMeters} metres, ${world.lives} lives, ${world.stage.stage.name}.`;
  } else if (state === RUN_STATE.ESCAPED) {
    message = `Escaped! Final score ${world.score}. Press R to run again.`;
  } else if (state === RUN_STATE.CAUGHT) {
    message = `Caught! Final score ${world.score}. Press R to run again.`;
  }
  if (statusLine.textContent !== message) statusLine.textContent = message;
}

function handleMenus() {
  const click = input.takeClick();
  const enter = input.wasPressed('enter') || input.wasPressed(' ');
  if (world.state === RUN_STATE.TITLE && (enter || click)) {
    sound.ensure();
    sound.startMusic();
    sound.click();
    world.startRun();
  } else if ((world.state === RUN_STATE.ESCAPED || world.state === RUN_STATE.CAUGHT)
    && (input.wasPressed('r') || click)) {
    sound.click();
    world.restart();
  }
  if (input.wasPressed('p') && world.state === RUN_STATE.PLAY) paused = !paused;
  if (input.wasPressed('m')) {
    sound.ensure();
    sound.setMuted(!sound.muted);
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  handleMenus();
  if (!paused) {
    if (world.state === RUN_STATE.PLAY) {
      world.update(dt, input);
      playEvents();
    } else {
      world.updateAmbient(dt);
    }
  }
  renderer.render(world);
  announce();
  input.endFrame();
  requestAnimationFrame(frame);
}

if (shotName) {
  // Screenshot mode: no sound, no loop — one frame, then signal the shooter.
  runShot(world, shotName);
  renderer.render(world);
  window.__shotDone = true;
} else {
  requestAnimationFrame(frame);
}
