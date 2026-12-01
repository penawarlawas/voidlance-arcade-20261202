import { ENEMY, FIELD, PLAYER } from './config.js';

export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_KILL = 4;
export const EVENT_SHOOT = 8;
export const EVENT_GRAZE = 16;

const EDGE = 34;
const TAU = Math.PI * 2;
const EMPTY_INPUT = Object.freeze({ x: 0, y: 0, aimX: FIELD.width / 2, aimY: 0, fire: false, dash: false });

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function unit(x, y) {
  const length = Math.hypot(x, y);
  return length > 0.0001 ? { x: x / length, y: y / length } : { x: 0, y: -1 };
}

function touches(a, b, padding = 0) {
  const radius = a.radius + b.radius + padding;
  return (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= radius ** 2;
}

export function createWorld(rng) {
  const player = {
    x: FIELD.width / 2,
    y: FIELD.height / 2,
    radius: PLAYER.radius,
    angle: -Math.PI / 2,
    invulnerable: 0,
    fireTimer: 0,
    dashTimer: 0,
    dashCooldown: 0,
    dashX: 0,
    dashY: -1,
    dashSerial: 0,
  };

  const state = {
    player,
    enemies: [],
    bullets: [],
    particles: [],
    wave: 0,
    score: 0,
    lives: 3,
    combo: 0,
    maxCombo: 0,
    time: 0,
    waveClearTimer: 0,
    waveBanner: 0,
    boss: null,
    flags: { title: true, over: false, lockWave: false, shake: 0, flash: 0 },
  };

  let enemyId = 0;
  let queuedEvents = 0;

  function emit(event) {
    queuedEvents |= event;
  }

  function particle(x, y, color, speed, life, size, angle = rng() * TAU) {
    if (state.particles.length >= 420) state.particles.shift();
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life,
      maxLife: life,
      size,
      color,
    });
  }

  function burst(x, y, color, count, force = 180) {
    for (let index = 0; index < count; index += 1) {
      particle(x, y, color, force * (0.3 + rng() * 0.9), 0.28 + rng() * 0.5, 1.5 + rng() * 3.5);
    }
  }

  function edgePoint(radius) {
    const side = Math.floor(rng() * 4);
    if (side === 0) return { x: 60 + rng() * (FIELD.width - 120), y: -radius };
    if (side === 1) return { x: FIELD.width + radius, y: 60 + rng() * (FIELD.height - 120) };
    if (side === 2) return { x: 60 + rng() * (FIELD.width - 120), y: FIELD.height + radius };
    return { x: -radius, y: 60 + rng() * (FIELD.height - 120) };
  }

  function turretPoint() {
    const side = Math.floor(rng() * 4);
    if (side === 0) return { x: 80 + rng() * (FIELD.width - 160), y: 62 };
    if (side === 1) return { x: FIELD.width - 62, y: 80 + rng() * (FIELD.height - 160) };
    if (side === 2) return { x: 80 + rng() * (FIELD.width - 160), y: FIELD.height - 62 };
    return { x: 62, y: 80 + rng() * (FIELD.height - 160) };
  }

  function makeEnemy(kind, position = null) {
    const spec = ENEMY[kind];
    const spawn = position ?? (kind === 'turret' ? turretPoint() : edgePoint(spec.radius));
    const direction = unit(player.x - spawn.x, player.y - spawn.y);
    const enemy = {
      id: enemyId += 1,
      kind,
      x: spawn.x,
      y: spawn.y,
      vx: direction.x * spec.speed,
      vy: direction.y * spec.speed,
      hp: spec.hp,
      maxHp: spec.hp,
      radius: spec.radius,
      age: 0,
      attackTimer: kind === 'warden' ? 1.1 : 0.7 + rng() * 0.7,
      spawnTimer: 2.5,
      phase: rng() * TAU,
      grazeSerial: -1,
      dead: false,
    };
    state.enemies.push(enemy);
    if (kind === 'warden') state.boss = enemy;
    return enemy;
  }

  function reset() {
    state.enemies.length = 0;
    state.bullets.length = 0;
    state.particles.length = 0;
    state.wave = 0;
    state.score = 0;
    state.lives = 3;
    state.combo = 0;
    state.maxCombo = 0;
    state.time = 0;
    state.waveClearTimer = 0;
    state.waveBanner = 0;
    state.boss = null;
    state.flags.title = true;
    state.flags.over = false;
    state.flags.lockWave = false;
    state.flags.shake = 0;
    state.flags.flash = 0;
    player.x = FIELD.width / 2;
    player.y = FIELD.height * 0.58;
    player.angle = -Math.PI / 2;
    player.invulnerable = 0;
    player.fireTimer = 0;
    player.dashTimer = 0;
    player.dashCooldown = 0;
    player.dashX = 0;
    player.dashY = -1;
    player.dashSerial = 0;
    queuedEvents = 0;
  }

  function spawnWave(number) {
    state.wave = number;
    state.waveClearTimer = 0;
    state.waveBanner = 1.45;
    if (number % 5 === 0) {
      makeEnemy('warden', { x: FIELD.width / 2, y: -ENEMY.warden.radius });
      return;
    }

    const total = Math.min(22, 4 + number * 2);
    for (let index = 0; index < total; index += 1) {
      const roll = rng();
      let kind = 'drone';
      if (number >= 4 && roll > 0.78) kind = 'turret';
      else if (number >= 3 && roll > 0.55) kind = 'splitter';
      else if (number >= 2 && roll > 0.3) kind = 'dart';
      makeEnemy(kind);
    }
  }

  function fire() {
    if (state.flags.over || player.fireTimer > 0) return false;
    const dx = Math.cos(player.angle);
    const dy = Math.sin(player.angle);
    state.bullets.push({
      owner: 'player',
      x: player.x + dx * 22,
      y: player.y + dy * 22,
      vx: dx * PLAYER.bulletSpeed,
      vy: dy * PLAYER.bulletSpeed,
      radius: 4,
      life: 1.25,
      color: '#4dfcff',
      dead: false,
    });
    player.fireTimer = PLAYER.fireCadence;
    particle(player.x + dx * 19, player.y + dy * 19, '#d7ffff', 65, 0.13, 3, player.angle + Math.PI);
    emit(EVENT_SHOOT);
    return true;
  }

  function dash(direction = null) {
    if (state.flags.over || player.dashCooldown > 0 || player.dashTimer > 0) return false;
    const chosen = direction && Math.hypot(direction.x, direction.y) > 0.1
      ? unit(direction.x, direction.y)
      : { x: Math.cos(player.angle), y: Math.sin(player.angle) };
    player.dashX = chosen.x;
    player.dashY = chosen.y;
    player.dashTimer = PLAYER.dashTime;
    player.dashCooldown = PLAYER.dashCooldown;
    player.invulnerable = Math.max(player.invulnerable, PLAYER.dashTime + 0.06);
    player.dashSerial += 1;
    for (let index = 0; index < 12; index += 1) {
      particle(player.x, player.y, '#4dfcff', 55 + rng() * 180, 0.2 + rng() * 0.25, 2 + rng() * 3, Math.atan2(-chosen.y, -chosen.x) + (rng() - 0.5) * 0.8);
    }
    return true;
  }

  function enemyBullet(x, y, angle, speed = 210, radius = 6, color = '#ff315f') {
    state.bullets.push({
      owner: 'enemy', x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      radius, life: 5, color, dead: false,
    });
  }

  function scoreKill(enemy) {
    state.combo += 1;
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    const multiplier = Math.min(5, 1 + state.combo * 0.1);
    state.score += Math.round(ENEMY[enemy.kind].score * multiplier);
  }

  function killEnemy(enemy) {
    if (enemy.dead) return;
    enemy.dead = true;
    scoreKill(enemy);
    emit(EVENT_KILL);
    state.flags.shake = Math.max(state.flags.shake, enemy.kind === 'warden' ? 0.65 : 0.22);
    burst(enemy.x, enemy.y, ENEMY[enemy.kind].color, enemy.kind === 'warden' ? 70 : 14, enemy.kind === 'warden' ? 340 : 190);
    if (enemy.kind === 'splitter') {
      for (let index = 0; index < 2; index += 1) {
        const angle = enemy.phase + index * Math.PI;
        const child = makeEnemy('drone', {
          x: enemy.x + Math.cos(angle) * 12,
          y: enemy.y + Math.sin(angle) * 12,
        });
        child.vx = Math.cos(angle) * ENEMY.drone.speed * 1.7;
        child.vy = Math.sin(angle) * ENEMY.drone.speed * 1.7;
      }
    }
    if (enemy === state.boss) state.boss = null;
  }

  function hitPlayer() {
    if (player.invulnerable > 0 || player.dashTimer > 0 || state.flags.over) return false;
    state.lives -= 1;
    state.combo = 0;
    player.invulnerable = PLAYER.iframes;
    state.flags.shake = 0.75;
    state.flags.flash = 0.22;
    burst(player.x, player.y, '#4dfcff', 30, 300);
    emit(EVENT_HIT);
    if (state.lives <= 0) {
      state.lives = 0;
      state.flags.over = true;
      emit(EVENT_OVER);
    }
    return true;
  }

  function controlsFrom(input, override) {
    if (override) return override;
    if (!input) return EMPTY_INPUT;
    const x = Number(input.right) - Number(input.left);
    const y = Number(input.down) - Number(input.up);
    return {
      x, y,
      aimX: input.mouse?.x ?? player.x + Math.cos(player.angle) * 100,
      aimY: input.mouse?.y ?? player.y + Math.sin(player.angle) * 100,
      fire: Boolean(input.fire),
      dash: Boolean(input.dash),
    };
  }

  function movePlayer(dt, control) {
    const movement = unit(control.x || 0, control.y || 0);
    const moving = Math.hypot(control.x || 0, control.y || 0) > 0.01;
    const aimX = Number.isFinite(control.aimX) ? control.aimX : player.x + Math.cos(player.angle) * 100;
    const aimY = Number.isFinite(control.aimY) ? control.aimY : player.y + Math.sin(player.angle) * 100;
    if (Math.hypot(aimX - player.x, aimY - player.y) > 1) player.angle = Math.atan2(aimY - player.y, aimX - player.x);
    if (control.dash) dash(moving ? movement : null);

    let dx = moving ? movement.x * PLAYER.speed : 0;
    let dy = moving ? movement.y * PLAYER.speed : 0;
    if (player.dashTimer > 0) {
      dx = player.dashX * PLAYER.dashSpeed;
      dy = player.dashY * PLAYER.dashSpeed;
      particle(player.x, player.y, '#4dfcff', 12, 0.19, 3 + rng() * 3, rng() * TAU);
    }
    player.x = clamp(player.x + dx * dt, EDGE, FIELD.width - EDGE);
    player.y = clamp(player.y + dy * dt, EDGE + 34, FIELD.height - EDGE);
    if (control.fire) fire();
  }

  function updateEnemy(enemy, dt) {
    enemy.age += dt;
    enemy.attackTimer -= dt;
    enemy.spawnTimer -= dt;
    const spec = ENEMY[enemy.kind];

    if (enemy.kind === 'drone' || enemy.kind === 'splitter') {
      const desired = unit(player.x - enemy.x, player.y - enemy.y);
      const wobble = enemy.kind === 'splitter' ? Math.sin(state.time * 2.2 + enemy.phase) * 0.35 : 0;
      const angle = Math.atan2(desired.y, desired.x) + wobble;
      enemy.vx = Math.cos(angle) * spec.speed;
      enemy.vy = Math.sin(angle) * spec.speed;
    } else if (enemy.kind === 'turret') {
      enemy.vx = 0;
      enemy.vy = 0;
      if (enemy.attackTimer <= 0) {
        enemyBullet(enemy.x, enemy.y, Math.atan2(player.y - enemy.y, player.x - enemy.x), 220, 6, '#ffd84a');
        enemy.attackTimer = 1.4 + rng() * 0.45;
      }
    } else if (enemy.kind === 'warden') {
      const targetX = FIELD.width / 2 + Math.sin(state.time * 0.55) * 260;
      const targetY = 165 + Math.sin(state.time * 0.8) * 45;
      const desired = unit(targetX - enemy.x, targetY - enemy.y);
      enemy.vx = desired.x * spec.speed;
      enemy.vy = desired.y * spec.speed;
      if (enemy.attackTimer <= 0) {
        const offset = state.time * 0.45;
        for (let index = 0; index < 14; index += 1) enemyBullet(enemy.x, enemy.y, offset + index * TAU / 14, 175, 7, '#ff315f');
        enemy.attackTimer = 1.55;
        state.flags.shake = Math.max(state.flags.shake, 0.16);
      }
      if (enemy.spawnTimer <= 0) {
        const angle = rng() * TAU;
        makeEnemy('drone', { x: enemy.x + Math.cos(angle) * 76, y: enemy.y + Math.sin(angle) * 76 });
        enemy.spawnTimer = 2.8;
      }
    }

    enemy.x += enemy.vx * dt;
    enemy.y += enemy.vy * dt;

    if (!touches(player, enemy)) return;
    if (player.dashTimer > 0) {
      if (enemy.grazeSerial !== player.dashSerial) {
        enemy.grazeSerial = player.dashSerial;
        state.score += 25;
        state.combo += 1;
        state.maxCombo = Math.max(state.maxCombo, state.combo);
        burst(player.x, player.y, '#ffd84a', 9, 125);
        emit(EVENT_GRAZE);
      }
    } else {
      hitPlayer();
    }
  }

  function updateBullets(dt) {
    for (const bullet of state.bullets) {
      if (bullet.dead) continue;
      bullet.x += bullet.vx * dt;
      bullet.y += bullet.vy * dt;
      bullet.life -= dt;
      if (bullet.life <= 0 || bullet.x < -80 || bullet.x > FIELD.width + 80 || bullet.y < -80 || bullet.y > FIELD.height + 80) {
        bullet.dead = true;
        continue;
      }
      if (bullet.owner === 'enemy') {
        if (touches(bullet, player)) {
          bullet.dead = true;
          hitPlayer();
        }
        continue;
      }
      for (const enemy of state.enemies) {
        if (enemy.dead || !touches(bullet, enemy)) continue;
        bullet.dead = true;
        enemy.hp -= 1;
        burst(bullet.x, bullet.y, ENEMY[enemy.kind].color, 4, 75);
        if (enemy.hp <= 0) killEnemy(enemy);
        break;
      }
    }
    state.bullets = state.bullets.filter((bullet) => !bullet.dead);
  }

  function updateParticles(dt) {
    for (const spark of state.particles) {
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      spark.vx *= 0.975;
      spark.vy *= 0.975;
      spark.life -= dt;
    }
    state.particles = state.particles.filter((spark) => spark.life > 0);
  }

  function step(dt, inputState, autopilotDir = null) {
    let events = queuedEvents;
    queuedEvents = 0;
    state.time += dt;
    state.flags.shake = Math.max(0, state.flags.shake - dt * 2.8);
    state.flags.flash = Math.max(0, state.flags.flash - dt);
    state.waveBanner = Math.max(0, state.waveBanner - dt);
    player.invulnerable = Math.max(0, player.invulnerable - dt);
    player.fireTimer = Math.max(0, player.fireTimer - dt);
    player.dashTimer = Math.max(0, player.dashTimer - dt);
    player.dashCooldown = Math.max(0, player.dashCooldown - dt);

    if (!state.flags.title && !state.flags.over) {
      const control = controlsFrom(inputState, autopilotDir);
      movePlayer(dt, control);
      for (const enemy of state.enemies) if (!enemy.dead) updateEnemy(enemy, dt);
      updateBullets(dt);
      state.enemies = state.enemies.filter((enemy) => !enemy.dead);

      if (state.enemies.length === 0 && state.wave > 0) {
        state.waveClearTimer += dt;
        if (state.waveClearTimer >= 1.25) spawnWave(state.flags.lockWave ? state.wave : state.wave + 1);
      } else {
        state.waveClearTimer = 0;
      }
    }

    updateParticles(dt);
    events |= queuedEvents;
    queuedEvents = 0;
    return events;
  }

  reset();
  return { state, reset, step, spawnWave, fire, dash };
}
