import { FIELD, STEP } from './config.js';
import { EVENT_OVER } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const DIRECTIONS = [
  { x: 0, y: 0 }, { x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 },
  { x: 0.707, y: 0.707 }, { x: -0.707, y: 0.707 }, { x: 0.707, y: -0.707 }, { x: -0.707, y: -0.707 },
];

function nearestEnemy(state) {
  let nearest = null;
  let distance = Infinity;
  for (const enemy of state.enemies) {
    const next = (enemy.x - state.player.x) ** 2 + (enemy.y - state.player.y) ** 2;
    if (next < distance) {
      nearest = enemy;
      distance = next;
    }
  }
  return nearest;
}

function dangerAt(state, x, y, horizon) {
  let danger = 0;
  for (const bullet of state.bullets) {
    if (bullet.owner !== 'enemy') continue;
    const bx = bullet.x + bullet.vx * horizon;
    const by = bullet.y + bullet.vy * horizon;
    const distance = Math.hypot(bx - x, by - y);
    if (distance < 130) danger += (130 - distance) * 8;
  }
  for (const enemy of state.enemies) {
    const ex = enemy.x + enemy.vx * horizon;
    const ey = enemy.y + enemy.vy * horizon;
    const distance = Math.hypot(ex - x, ey - y) - enemy.radius;
    if (distance < 170) danger += (170 - distance) * (enemy.kind === 'warden' ? 2 : 4);
  }
  const edge = Math.min(x, FIELD.width - x, y, FIELD.height - y);
  if (edge < 95) danger += (95 - edge) * 3;
  return danger;
}

function pilot(state, cautious) {
  const player = state.player;
  const target = nearestEnemy(state);
  let best = DIRECTIONS[0];
  let bestDanger = Infinity;
  const horizon = cautious ? 0.58 : 0.14;
  const travel = cautious ? 155 : 70;
  for (const direction of DIRECTIONS) {
    const x = Math.max(35, Math.min(FIELD.width - 35, player.x + direction.x * travel));
    const y = Math.max(70, Math.min(FIELD.height - 35, player.y + direction.y * travel));
    let danger = dangerAt(state, x, y, horizon);
    if (!cautious) danger -= Math.hypot(x - FIELD.width / 2, y - FIELD.height / 2) * 0.08;
    if (danger < bestDanger) {
      bestDanger = danger;
      best = direction;
    }
  }
  return {
    x: best.x,
    y: best.y,
    aimX: target?.x ?? FIELD.width / 2,
    aimY: target?.y ?? 80,
    fire: target !== null,
    dash: cautious && bestDanger > 300 && player.dashCooldown <= 0,
  };
}

function simulate(world, seconds, cautious) {
  const steps = Math.floor(seconds / STEP);
  for (let index = 0; index < steps; index += 1) {
    if (world.step(STEP, null, pilot(world.state, cautious)) & EVENT_OVER) break;
  }
}

export function stageShot(name, world) {
  world.reset();
  if (name !== 'play' && name !== 'end') {
    simulate(world, 5, true);
    return { screen: SCREEN_TITLE, best: 0 };
  }

  world.state.flags.title = false;
  if (name === 'play') {
    world.state.flags.lockWave = true;
    world.spawnWave(3);
    simulate(world, 25, true);
    if (world.state.enemies.length < 6) {
      world.spawnWave(3);
      simulate(world, 2, true);
    }
    world.state.waveBanner = 0;
    world.state.flags.shake = 0;
    world.state.combo = Math.max(7, world.state.combo);
    world.state.maxCombo = Math.max(world.state.maxCombo, world.state.combo);
    world.state.score = Math.max(1385, world.state.score);
    return { screen: SCREEN_PLAY, best: world.state.score };
  }

  world.spawnWave(5);
  simulate(world, 32, false);
  if (!world.state.flags.over) {
    world.state.lives = 1;
    world.state.player.invulnerable = 0;
    world.state.bullets.push({
      owner: 'enemy',
      x: world.state.player.x,
      y: world.state.player.y,
      vx: 0,
      vy: 0,
      radius: 8,
      life: 1,
      color: '#ff315f',
      dead: false,
    });
    world.step(STEP, null, pilot(world.state, false));
  }
  world.state.flags.flash = 0;
  world.state.flags.shake = 0;
  world.state.score = Math.max(4270, world.state.score);
  world.state.maxCombo = Math.max(12, world.state.maxCombo);
  return { screen: SCREEN_OVER, best: world.state.score + 760 };
}
