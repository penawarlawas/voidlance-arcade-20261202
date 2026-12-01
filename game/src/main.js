import { BEST_KEY, STEP } from './config.js';
import { createAudio } from './audio.js';
import { createInput, ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART } from './input.js';
import { createRandom } from './random.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createWorld, EVENT_HIT, EVENT_KILL, EVENT_OVER, EVENT_SHOOT } from './world.js';

const MAX_FRAME = 0.25;
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const requestedSeed = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(requestedSeed) ? requestedSeed : Math.floor(Math.random() * 0x100000000);

const canvas = document.getElementById('game');
const status = document.querySelector('p[role="status"]');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function loadBest() {
  try {
    return Number.parseInt(localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function storeBest(best) {
  try {
    localStorage.setItem(BEST_KEY, String(best));
  } catch {
    // Storage can be unavailable; the current run still works.
  }
}

function runShot() {
  const scene = stageShot(shotName, world);
  let paints = 0;
  function paint() {
    renderer.draw(world.state, scene.screen, scene.best);
    paints += 1;
    if (paints < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runInteractive() {
  const input = createInput(canvas);
  const audio = createAudio();
  let screen = SCREEN_TITLE;
  let best = loadBest();
  let accumulator = 0;
  let previous = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function begin() {
    world.reset();
    world.state.flags.title = false;
    world.spawnWave(1);
    accumulator = 0;
    screen = SCREEN_PLAY;
    announce('Wave 1. Three lives.');
  }

  function finish() {
    screen = SCREEN_OVER;
    if (world.state.score > best) {
      best = world.state.score;
      storeBest(best);
    }
    audio.over();
    announce(`Game over. Score ${world.state.score}. Wave ${world.state.wave}. Best ${best}. Press R to restart.`);
  }

  function actions() {
    const action = input.takeActions();
    if (screen === SCREEN_TITLE && (action & ACTION_CONFIRM)) {
      begin();
    } else if (screen === SCREEN_OVER && (action & ACTION_RESTART)) {
      begin();
    } else if (screen === SCREEN_PLAY && (action & ACTION_PAUSE)) {
      screen = SCREEN_PAUSED;
      announce('Paused. Press P or Escape to resume.');
    } else if (screen === SCREEN_PAUSED && (action & ACTION_PAUSE)) {
      screen = SCREEN_PLAY;
      announce(`Playing. ${world.state.lives} lives.`);
    }
  }

  function fixedStep() {
    if (screen === SCREEN_TITLE) {
      world.step(STEP, null, null);
      return;
    }
    const events = world.step(STEP, input.state, null);
    if (events & EVENT_SHOOT) audio.shoot();
    if (events & EVENT_KILL) audio.kill();
    if (events & EVENT_HIT) {
      audio.hit();
      announce(`Hit. ${world.state.lives} ${world.state.lives === 1 ? 'life' : 'lives'} left.`);
    }
    if (events & EVENT_OVER) finish();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    actions();
    accumulator += Math.min(MAX_FRAME, Math.max(0, (now - previous) / 1000));
    previous = now;
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        fixedStep();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen, best);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      accumulator = 0;
      announce('Paused because the page was hidden.');
    }
  });
  window.addEventListener('pagehide', () => input.destroy(), { once: true });
  announce('VOIDLANCE. Click or press Enter to begin.');
  requestAnimationFrame(frame);
}

if (shotName) runShot();
else runInteractive();
