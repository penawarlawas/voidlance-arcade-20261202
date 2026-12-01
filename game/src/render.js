import { COLORS, ENEMY, FIELD, PLAYER } from './config.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const TAU = Math.PI * 2;

function polygon(context, sides, radius, rotation = 0) {
  context.beginPath();
  for (let index = 0; index < sides; index += 1) {
    const angle = rotation + index * TAU / sides;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (index === 0) context.moveTo(x, y);
    else context.lineTo(x, y);
  }
  context.closePath();
}

function glowText(context, text, x, y, size, color, align = 'center', weight = 700) {
  context.save();
  context.font = `${weight} ${size}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  context.textAlign = align;
  context.textBaseline = 'middle';
  context.fillStyle = color;
  context.shadowColor = color;
  context.shadowBlur = size * 0.35;
  context.fillText(text, x, y);
  context.shadowBlur = size * 0.08;
  context.fillStyle = COLORS.white;
  context.globalAlpha = 0.88;
  context.fillText(text, x, y - 1);
  context.restore();
}

function plainText(context, text, x, y, size, color = COLORS.muted, align = 'center', weight = 500) {
  context.save();
  context.font = `${weight} ${size}px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace`;
  context.textAlign = align;
  context.textBaseline = 'middle';
  context.fillStyle = color;
  context.fillText(text, x, y);
  context.restore();
}

export function createRenderer(canvas) {
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;
  const context = canvas.getContext('2d', { alpha: false });

  function background(time) {
    context.fillStyle = COLORS.void;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    context.save();
    context.strokeStyle = COLORS.grid;
    context.lineWidth = 1;
    context.globalAlpha = 0.35;
    const drift = (time * 9) % 40;
    for (let x = -40 + drift; x <= FIELD.width + 40; x += 40) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, FIELD.height);
      context.stroke();
    }
    for (let y = -40 + drift; y <= FIELD.height + 40; y += 40) {
      context.beginPath();
      context.moveTo(0, y);
      context.lineTo(FIELD.width, y);
      context.stroke();
    }
    context.globalAlpha = 0.45;
    context.strokeStyle = '#27305a';
    context.strokeRect(24.5, 24.5, FIELD.width - 49, FIELD.height - 49);
    context.restore();

    const haze = context.createRadialGradient(FIELD.width / 2, FIELD.height / 2, 40, FIELD.width / 2, FIELD.height / 2, 700);
    haze.addColorStop(0, 'rgba(32,25,72,0.18)');
    haze.addColorStop(0.55, 'rgba(7,7,16,0)');
    haze.addColorStop(1, 'rgba(0,0,4,0.72)');
    context.fillStyle = haze;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function shipShape(size) {
    context.beginPath();
    context.moveTo(size, 0);
    context.lineTo(-size * 0.72, size * 0.66);
    context.lineTo(-size * 0.38, 0);
    context.lineTo(-size * 0.72, -size * 0.66);
    context.closePath();
  }

  function drawShip(player) {
    if (player.invulnerable > 0 && Math.floor(player.invulnerable * 14) % 2 === 0 && player.dashTimer <= 0) return;
    context.save();
    context.translate(player.x, player.y);
    context.rotate(player.angle);
    context.globalCompositeOperation = 'lighter';
    context.shadowColor = COLORS.cyan;
    context.shadowBlur = player.dashTimer > 0 ? 34 : 20;
    shipShape(PLAYER.radius + 3);
    context.fillStyle = 'rgba(77,252,255,0.2)';
    context.fill();
    context.lineWidth = 2.5;
    context.strokeStyle = COLORS.cyan;
    context.stroke();
    context.beginPath();
    context.moveTo(-11, 0);
    context.lineTo(-23 - (Math.sin(player.x + player.y) + 1) * 4, 0);
    context.strokeStyle = '#4e7cff';
    context.lineWidth = 4;
    context.stroke();
    context.restore();

    if (player.dashCooldown > 0) {
      context.save();
      context.strokeStyle = 'rgba(77,252,255,0.25)';
      context.lineWidth = 2;
      context.beginPath();
      context.arc(player.x, player.y, 24, -Math.PI / 2, -Math.PI / 2 + TAU * (1 - player.dashCooldown / PLAYER.dashCooldown));
      context.stroke();
      context.restore();
    }
  }

  function drawEnemy(enemy) {
    const color = ENEMY[enemy.kind].color;
    context.save();
    context.translate(enemy.x, enemy.y);
    context.globalCompositeOperation = 'lighter';
    context.shadowColor = color;
    context.shadowBlur = enemy.kind === 'warden' ? 30 : 17;
    context.strokeStyle = color;
    context.fillStyle = `${color}24`;
    context.lineWidth = enemy.kind === 'warden' ? 4 : 2.5;

    if (enemy.kind === 'drone') {
      context.rotate(enemy.age * 1.5 + enemy.phase);
      polygon(context, 6, enemy.radius, Math.PI / 6);
      context.fill();
      context.stroke();
      polygon(context, 3, enemy.radius * 0.45, -Math.PI / 2);
      context.stroke();
    } else if (enemy.kind === 'dart') {
      context.rotate(Math.atan2(enemy.vy, enemy.vx));
      context.beginPath();
      context.moveTo(enemy.radius * 1.6, 0);
      context.lineTo(-enemy.radius, enemy.radius * 0.75);
      context.lineTo(-enemy.radius * 0.45, 0);
      context.lineTo(-enemy.radius, -enemy.radius * 0.75);
      context.closePath();
      context.fill();
      context.stroke();
    } else if (enemy.kind === 'splitter') {
      context.rotate(-enemy.age * 0.6 + enemy.phase);
      polygon(context, 8, enemy.radius, Math.PI / 8);
      context.fill();
      context.stroke();
      context.rotate(enemy.age * 1.7);
      context.beginPath();
      context.moveTo(-enemy.radius * 0.65, 0);
      context.lineTo(enemy.radius * 0.65, 0);
      context.moveTo(0, -enemy.radius * 0.65);
      context.lineTo(0, enemy.radius * 0.65);
      context.stroke();
    } else if (enemy.kind === 'turret') {
      context.rotate(Math.sin(enemy.phase) * 0.2);
      context.strokeRect(-enemy.radius * 0.72, -enemy.radius * 0.72, enemy.radius * 1.44, enemy.radius * 1.44);
      context.rotate(Math.atan2(enemy.vy, enemy.vx));
      context.beginPath();
      context.arc(0, 0, enemy.radius * 0.48, 0, TAU);
      context.moveTo(enemy.radius * 0.45, 0);
      context.lineTo(enemy.radius * 1.2, 0);
      context.stroke();
    } else {
      context.rotate(enemy.age * 0.22);
      polygon(context, 10, enemy.radius, Math.PI / 10);
      context.fill();
      context.stroke();
      context.rotate(-enemy.age * 0.8);
      polygon(context, 6, enemy.radius * 0.68, Math.PI / 6);
      context.strokeStyle = '#ff8baf';
      context.stroke();
      context.beginPath();
      context.arc(0, 0, enemy.radius * (0.27 + Math.sin(enemy.age * 4) * 0.035), 0, TAU);
      context.fillStyle = '#ff315f';
      context.fill();
    }
    context.restore();

    if (enemy.maxHp > 1 && enemy.kind !== 'warden') {
      const width = enemy.radius * 1.8;
      context.fillStyle = 'rgba(255,255,255,0.1)';
      context.fillRect(enemy.x - width / 2, enemy.y + enemy.radius + 8, width, 3);
      context.fillStyle = color;
      context.fillRect(enemy.x - width / 2, enemy.y + enemy.radius + 8, width * enemy.hp / enemy.maxHp, 3);
    }
  }

  function drawBullets(bullets) {
    context.save();
    context.globalCompositeOperation = 'lighter';
    for (const bullet of bullets) {
      context.shadowColor = bullet.color;
      context.shadowBlur = bullet.owner === 'player' ? 15 : 12;
      context.strokeStyle = bullet.color;
      context.fillStyle = bullet.color;
      if (bullet.owner === 'player') {
        const length = Math.hypot(bullet.vx, bullet.vy) || 1;
        context.lineWidth = bullet.radius * 1.4;
        context.beginPath();
        context.moveTo(bullet.x, bullet.y);
        context.lineTo(bullet.x - bullet.vx / length * 16, bullet.y - bullet.vy / length * 16);
        context.stroke();
      } else {
        context.beginPath();
        context.arc(bullet.x, bullet.y, bullet.radius, 0, TAU);
        context.fill();
      }
    }
    context.restore();
  }

  function drawParticles(particles) {
    context.save();
    context.globalCompositeOperation = 'lighter';
    for (const spark of particles) {
      const alpha = Math.max(0, spark.life / spark.maxLife);
      context.globalAlpha = alpha;
      context.fillStyle = spark.color;
      context.shadowColor = spark.color;
      context.shadowBlur = 8;
      context.fillRect(spark.x - spark.size / 2, spark.y - spark.size / 2, spark.size, spark.size);
    }
    context.restore();
  }

  function lifeIcon(x, y, alive) {
    context.save();
    context.translate(x, y);
    context.rotate(-Math.PI / 2);
    context.globalAlpha = alive ? 1 : 0.16;
    context.strokeStyle = alive ? COLORS.cyan : COLORS.muted;
    context.shadowColor = COLORS.cyan;
    context.shadowBlur = alive ? 10 : 0;
    context.lineWidth = 1.7;
    shipShape(8);
    context.stroke();
    context.restore();
  }

  function bossBar(boss) {
    if (!boss) return;
    const width = 430;
    const x = (FIELD.width - width) / 2;
    plainText(context, 'WARDEN // CORE INTEGRITY', FIELD.width / 2, 20, 12, '#ff8baf', 'center', 700);
    context.fillStyle = 'rgba(255,49,95,0.13)';
    context.fillRect(x, 31, width, 9);
    context.shadowColor = COLORS.danger;
    context.shadowBlur = 12;
    context.fillStyle = COLORS.danger;
    context.fillRect(x, 31, width * Math.max(0, boss.hp) / boss.maxHp, 9);
    context.shadowBlur = 0;
    context.strokeStyle = 'rgba(255,139,175,0.5)';
    context.strokeRect(x - 1, 30, width + 2, 11);
  }

  function hud(state) {
    plainText(context, 'LIVES', 42, 44, 12, COLORS.muted, 'left', 700);
    for (let index = 0; index < 3; index += 1) lifeIcon(52 + index * 27, 69, index < state.lives);

    plainText(context, 'SCORE', FIELD.width / 2, 63, 12, COLORS.muted, 'center', 700);
    glowText(context, String(state.score).padStart(7, '0'), FIELD.width / 2, 91, 30, COLORS.cyan);
    if (state.combo > 1) {
      const multiplier = Math.min(5, 1 + state.combo * 0.1).toFixed(1);
      glowText(context, `${state.combo} CHAIN  ×${multiplier}`, FIELD.width / 2, 122, 14, COLORS.gold, 'center', 700);
    }

    plainText(context, 'WAVE', FIELD.width - 43, 44, 12, COLORS.muted, 'right', 700);
    glowText(context, String(state.wave).padStart(2, '0'), FIELD.width - 43, 74, 28, COLORS.magenta, 'right');
    bossBar(state.boss);

    if (state.waveBanner > 0) {
      const alpha = Math.min(1, state.waveBanner * 2, (1.45 - state.waveBanner) * 4);
      context.save();
      context.globalAlpha = Math.max(0, alpha);
      glowText(context, state.wave % 5 === 0 ? 'WARDEN SIGNAL' : `WAVE ${state.wave}`, FIELD.width / 2, FIELD.height / 2 - 105, 30, state.wave % 5 === 0 ? COLORS.danger : COLORS.violet);
      context.restore();
    }
  }

  function titleEnemies(time) {
    const kinds = ['drone', 'dart', 'splitter', 'turret'];
    for (let index = 0; index < 10; index += 1) {
      const radius = ENEMY[kinds[index % kinds.length]].radius;
      const x = (index * 173 + time * (12 + index * 2)) % (FIELD.width + 140) - 70;
      const y = 92 + ((index * 109 + Math.sin(time * 0.5 + index) * 34) % 530 + 530) % 530;
      drawEnemy({
        kind: kinds[index % kinds.length], x, y, vx: 1, vy: 0, radius,
        age: time + index, phase: index * 0.71, hp: 1, maxHp: 1,
      });
    }
  }

  function panel(alpha = 0.72) {
    context.fillStyle = `rgba(4,4,13,${alpha})`;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const gradient = context.createLinearGradient(300, 0, 980, 0);
    gradient.addColorStop(0, 'rgba(77,252,255,0)');
    gradient.addColorStop(0.5, 'rgba(77,252,255,0.4)');
    gradient.addColorStop(1, 'rgba(77,252,255,0)');
    context.fillStyle = gradient;
    context.fillRect(300, 226, 680, 1);
    context.fillRect(300, 492, 680, 1);
  }

  function title(state) {
    titleEnemies(state.time);
    context.fillStyle = 'rgba(7,7,16,0.38)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    plainText(context, 'NEON ARENA SURVIVAL', FIELD.width / 2, 205, 14, COLORS.violet, 'center', 700);
    glowText(context, 'VOIDLANCE', FIELD.width / 2, 294, 82, COLORS.cyan, 'center', 800);
    context.save();
    context.globalAlpha = 0.45 + Math.sin(state.time * 3.5) * 0.2;
    glowText(context, 'CLICK OR PRESS ENTER', FIELD.width / 2, 390, 19, COLORS.white, 'center', 600);
    context.restore();
    plainText(context, 'WASD / ARROWS  MOVE     MOUSE  AIM     CLICK / SPACE  FIRE', FIELD.width / 2, 465, 14, COLORS.muted);
    plainText(context, 'SHIFT  PHASE DASH     P / ESC  PAUSE', FIELD.width / 2, 493, 14, COLORS.muted);
    plainText(context, 'DASH THROUGH HOSTILES TO GRAZE +25', FIELD.width / 2, 558, 13, COLORS.gold, 'center', 700);
  }

  function paused() {
    panel(0.76);
    glowText(context, 'PAUSED', FIELD.width / 2, 318, 54, COLORS.violet, 'center', 800);
    plainText(context, 'PRESS P OR ESC TO RESUME', FIELD.width / 2, 382, 16, COLORS.white);
  }

  function gameOver(state, best) {
    panel(0.82);
    plainText(context, 'SIGNAL LOST', FIELD.width / 2, 184, 14, COLORS.danger, 'center', 700);
    glowText(context, 'GAME OVER', FIELD.width / 2, 245, 56, COLORS.danger, 'center', 800);
    plainText(context, 'FINAL SCORE', FIELD.width / 2, 325, 13, COLORS.muted, 'center', 700);
    glowText(context, String(state.score).padStart(7, '0'), FIELD.width / 2, 364, 32, COLORS.cyan);
    plainText(context, `WAVE REACHED  ${state.wave}`, FIELD.width / 2, 414, 15, COLORS.white, 'center', 700);
    plainText(context, `BEST  ${String(best).padStart(7, '0')}     MAX CHAIN  ${state.maxCombo}`, FIELD.width / 2, 449, 14, COLORS.gold, 'center', 700);
    context.save();
    context.globalAlpha = 0.58 + Math.sin(state.time * 4) * 0.25;
    glowText(context, 'PRESS R TO RESTART', FIELD.width / 2, 528, 18, COLORS.white, 'center', 600);
    context.restore();
  }

  function postEffects(state) {
    if (state.flags.flash > 0) {
      context.fillStyle = `rgba(255,255,255,${Math.min(0.28, state.flags.flash)})`;
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    context.save();
    context.globalAlpha = 0.055;
    context.fillStyle = '#a7c8ff';
    for (let y = 1; y < FIELD.height; y += 4) context.fillRect(0, y, FIELD.width, 1);
    context.restore();

    const vignette = context.createRadialGradient(FIELD.width / 2, FIELD.height / 2, 250, FIELD.width / 2, FIELD.height / 2, 760);
    vignette.addColorStop(0, 'rgba(0,0,0,0)');
    vignette.addColorStop(1, 'rgba(0,0,0,0.58)');
    context.fillStyle = vignette;
    context.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function draw(state, screen, best) {
    background(state.time);
    if (screen === SCREEN_TITLE) {
      title(state);
      postEffects(state);
      return;
    }

    const shake = state.flags.shake * 10;
    context.save();
    context.translate(Math.sin(state.time * 91) * shake, Math.cos(state.time * 73) * shake);
    drawParticles(state.particles);
    drawBullets(state.bullets);
    for (const enemy of state.enemies) drawEnemy(enemy);
    drawShip(state.player);
    context.restore();
    hud(state);

    if (screen === SCREEN_PAUSED) paused();
    else if (screen === SCREEN_OVER) gameOver(state, best);
    postEffects(state);
  }

  return { draw };
}
