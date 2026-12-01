export const FIELD = Object.freeze({ width: 1280, height: 720 });

export const PLAYER = Object.freeze({
  speed: 350,
  radius: 15,
  fireCadence: 0.11,
  bulletSpeed: 940,
  dashSpeed: 980,
  dashTime: 0.14,
  dashCooldown: 1.5,
  iframes: 1.5,
});

export const ENEMY = Object.freeze({
  drone: Object.freeze({ hp: 1, speed: 92, radius: 15, score: 10, color: '#ff3eb5', behavior: 'chase' }),
  dart: Object.freeze({ hp: 1, speed: 245, radius: 12, score: 15, color: '#ff7b39', behavior: 'charge' }),
  splitter: Object.freeze({ hp: 2, speed: 68, radius: 23, score: 25, color: '#b56cff', behavior: 'split' }),
  turret: Object.freeze({ hp: 2, speed: 0, radius: 19, score: 30, color: '#ffd84a', behavior: 'turret' }),
  warden: Object.freeze({ hp: 40, speed: 44, radius: 58, score: 500, color: '#ff315f', behavior: 'boss' }),
});

export const STEP = 1 / 60;
export const BEST_KEY = 'voidlance.best';

export const COLORS = Object.freeze({
  void: '#070710',
  grid: '#18203b',
  cyan: '#4dfcff',
  blue: '#4e7cff',
  magenta: '#ff3eb5',
  violet: '#a970ff',
  orange: '#ff7b39',
  gold: '#ffd84a',
  danger: '#ff315f',
  white: '#f4fbff',
  muted: '#75809f',
});
