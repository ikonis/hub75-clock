// The scenes themselves: 64x32, drawn below the top row as a function of time in seconds.
// bake.js turns them into the files the clock plays.
//
// At brightness 1 the panel shows nothing for a channel below 113, so whatever has to stay
// visible in a dark room needs at least one channel above that. At brightness 2 the limit is 57.
// Grey is the trap: clouds at night are deep blue instead, with a pale moonlit edge.
import { FONTS } from './font.js';

// Filled in from a private file. Names never belong in this repo.
export const names = {};
const greeting = who => 'HAPPY BIRTHDAY' + (names[who] ? ' ' + names[who] : '');

const W = 64, H = 32, TOP = 7;
let F = new Uint8ClampedArray(W * H * 3), CLIP = TOP;
const px = (x, y, c) => {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || x >= W || y < CLIP || y >= H || !c) return;
  const i = (y * W + x) * 3; F[i] = c[0]; F[i + 1] = c[1]; F[i + 2] = c[2];
};
const add = (x, y, c, k) => {
  if (x < 0 || x >= W || y < CLIP || y >= H) return;
  const i = (y * W + x) * 3; for (let j = 0; j < 3; j++) F[i + j] = F[i + j] + c[j] * k;
};
const rect = (x, y, w, h, c) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) px(x + i, y + j, c); };
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const hash = n => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const mod = (a, b) => ((a % b) + b) % b;
let nite = false; // drawing the night version of a scene
const N = (day, night) => nite ? night : day;
let sky = (a, b) => { if (nite) a = b = [2, 2, 28]; for (let y = TOP; y < H; y++) rect(0, y, W, 1, mix(a, b, (y - TOP) / 24)); };
const spr = (art, x, y, pal, flip) => art.forEach((r, j) => {
  for (let i = 0; i < r.length; i++) { const c = pal[r[flip ? r.length - 1 - i : i]]; if (c) px(Math.round(x) + i, Math.round(y) + j, c); }
});
const disc = (cx, cy, r, c) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) if (x * x + y * y <= r * r + r * .6) px(cx + x, cy + y, typeof c === 'function' ? c(x, y) : c); };

// ---- shared pieces -------------------------------------------------------
const DAY = [[0, 14, 104], [0, 40, 86]], NIGHT = [[2, 2, 28], [2, 2, 28]];
const SUN = [255, 190, 30], PINE = [0, 62, 26], PINE_HI = [20, 135, 50], NPINE = [0, 26, 14], NPINE_HI = [10, 120, 60];
function sun(cx, cy, r, t) {
  const g = r + 5;
  for (let y = -g; y <= g; y++) for (let x = -g; x <= g; x++) {
    const d = Math.hypot(x, y); if (d > r && d < g) add(cx + x, cy + y, [150, 90, 10], (1 - (d - r) / (g - r)) * (.45 + .1 * Math.sin(t)));
  }
  disc(cx, cy, r, (x, y) => mix([255, 225, 90], SUN, Math.min(1, Math.hypot(x, y) / r)));
}
function moon(cx, cy, r) { disc(cx, cy, r, (x, y) => (x + 1) ** 2 + (y - 1) ** 2 < 2 || (x === 2 && y === -1) ? [165, 165, 150] : [235, 235, 205]); }
function stars(t, n, seed) {
  for (let i = 0; i < n; i++) {
    const k = .5 + .5 * Math.sin(t * (.6 + hash(i + seed) * 1.5) + i * 2), v = 95 + 140 * k;
    px(Math.floor(hash(i * 3 + seed) * 64), 8 + Math.floor(hash(i * 7 + seed) * 17), [v, v, v]);
  }
}
function pine(x, base, h, c, hi) {
  for (let j = 0; j < h; j++) {
    const w = Math.floor((j % 3 + j * .55) * .62);
    for (let i = -w; i <= w; i++) px(x + i, base - h + j, Math.abs(i) === w ? hi : c);
  }
  px(x, base, [90, 55, 25]);
}
const TREES = [[2, 9], [8, 6], [14, 8], [21, 5], [27, 7], [34, 5], [40, 8], [47, 6], [53, 9], [60, 7]];
function treeline(c, hi, k = 1, base = 31) { TREES.forEach(([x, h]) => pine(x, base, Math.round(h * k), c, hi)); }
function grass(t, c, hi, y = 30) {
  rect(0, y, W, H - y, c);
  for (let x = 0; x < W; x += 2) px(x + (Math.sin(t * 1.3 + x * .3) > .3 ? 1 : 0), y - 1, hash(x) > .5 ? hi : c);
}
const PUFF = {
  big: ['.....WWWW........', '...WWWWWWWW.WWW..', '.WWWWWWWWWWWWWWW.', 'WWWWWWWWWWWWWWWWW', 'GGWWWWWWGGWWWWGGG', '.GGGGGGGGGGGGGGG.'],
  mid: ['....WWW....', '.WWWWWWWW..', 'WWWWWWWWWWW', 'GGWWWGGWWGG', '.GGGGGGGGG.'],
  sml: ['..WWW...', '.WWWWWW.', 'WWWWWWWW', '.GGGGGG.'],
};
const DP = { W: [205, 210, 225], G: [118, 126, 152] }, NP = { E: [135, 145, 245], W: [30, 34, 132], G: [22, 26, 124] };
const NFILL = NP.W, NEDGE = NP.E;
PUFF.huge = ['........WWWWW.............', '.....WWWWWWWWWW..WWWW.....', '...WWWWWWWWWWWWWWWWWWWW...', '.WWWWWWWWWWWWWWWWWWWWWWWW.', 'WWWWWWWWWWWWWWWWWWWWWWWWWW', 'GGWWWWWWGGGWWWWWGGWWWWWGGG', '.GGGGGGGGGGGGGGGGGGGGGGGG.'];
// A palette with E gives the top of the shape a lit edge.
const drift = (art, y, speed, phase, span, t, pal) => {
  const x = mod(phase + t * speed, span) - art[0].length; spr(art, x, y, pal);
  if (pal.E) for (let i = 0; i < art[0].length; i++) { const j = art.findIndex(r => r[i] !== '.'); if (j >= 0) px(Math.round(x) + i, y + j, pal.E); }
};

// Scalloped cloud deck: filled from the top down to a bumpy lower edge.
function deck(t, bottom, r, gap, speed, seed, fill, edge) {
  if (nite && fill[2] < 113) { fill = NFILL; edge = NEDGE; }
  const s = t * speed;
  for (let x = 0; x < W; x++) {
    let yb = -9;
    const k0 = Math.floor((x + s - r) / gap);
    for (let k = k0; k <= k0 + Math.ceil(2 * r / gap) + 1; k++) {
      const dx = x + s - k * gap - hash(k + seed) * 2, cy = bottom - r + hash(k * 3 + seed) * 3 - 1;
      if (Math.abs(dx) < r) yb = Math.max(yb, cy + Math.sqrt(r * r - dx * dx));
    }
    yb = Math.round(yb);
    for (let y = TOP; y <= yb; y++) px(x, y, y === yb ? edge : fill);
  }
}
function packed(t, top, r, gap, speed, seed, hi, body, low) {
  const s = t * speed;
  for (let x = 0; x < W; x++) {
    let yt = 99; const k0 = Math.floor((x + s - r) / gap);
    for (let k = k0; k <= k0 + Math.ceil(2 * r / gap) + 1; k++) {
      const q = r - hash(k * 5 + seed) * 2, dx = x + s - k * gap - hash(k + seed) * 2;
      if (Math.abs(dx) < q) yt = Math.min(yt, top + r - Math.sqrt(q * q - dx * dx) + hash(k * 3 + seed) * 2);
    }
    if (yt > 90) yt = top + r; yt = Math.round(yt);
    for (let y = yt; y < H; y++) { const d = y - yt; px(x, y, d < 2 ? hi : d < 4 ? body : mix(body, low, Math.min(1, (d - 3) / 4))); }
  }
}
function rain(t, n, col, slant = .25, floor = 31) {
  for (let i = 0; i < n; i++) {
    const sp = 26 + hash(i) * 12, y = mod(t * sp + hash(i + 50) * 40, floor - 5) + 6, x = mod(hash(i + 9) * 64 - (y - 7) * slant, 64);
    px(x, y, col); px(x + slant, y - 1, mix([0, 0, 0], col, .75));
  }
}
function ripple(x, y, age, c) {
  if (age < 0 || age > 1) return;
  const r = Math.round(age * 5), k = mix(c, [40, 70, 110], age);
  if (!r) px(x, y, c); else { px(x - r, y, k); px(x + r, y, k); if (r < 4) { px(x - r + 1, y - 1, k); px(x + r - 1, y - 1, k); } }
}
const RAINC = [95, 140, 215];

// ---- creatures -----------------------------------------------------------
const HAWK = [['H.......H', '.HHHBHHH.', '...BBB...', '....T....'], ['...HBH...', '.HHBBBHH.', 'H...B...H', '....T....']];
const HAWKP = { H: [205, 130, 60], B: [150, 85, 35], T: [225, 90, 40] };
const FLY = [['AA.AA', 'ABKBA', '.AKA.', 'BA.AB'], ['..A..', '.AKA.', '.AKA.', '..B..']];
const DILLO = ['....AAAA....', '..BABABAB...', '.ABABABABAE.', 'TBABABABAHHH', 'T.AAAAAAA.HN'];
const DILLOP = { A: [205, 165, 130], B: [135, 100, 80], T: [170, 125, 100], H: [225, 180, 150], E: [240, 150, 140], N: [120, 60, 60] };
const OWL = ['B.....B', 'BBBBBBB', 'BYYBYYB', 'BYYOYYB', 'BBBBBBB', 'DBCBCBD', 'DBBCBBD', '.O...O.'];
const FROG = ['.WG.WG.', 'GKGGKGG', 'GGLLLGG', 'GG.G.GG'], FROGJ = ['.....GW.', '..GGGGKG', '.GGGLLG.', 'GG.G....', 'G.......'];
const FROGP = { G: [70, 215, 60], W: [235, 235, 180], K: [10, 30, 10], L: [190, 235, 120] };
const UMB = ['...RRR...', '.RRYRYRR.', 'RRYRRRYRR', '....W....', '.HH.W....', '.SS.W....', 'CCCSS....', 'CCC......', 'CCC......'];
const LEGS = [['.LLL.....', 'L...L....', '.....B...'], ['.LL......', '.LL......', '.B.B.....'], ['.LLL.....', 'L..L.....', 'B..B.....']];
const UMBP = { R: [235, 40, 60], Y: [255, 205, 60], W: [190, 190, 190], H: [120, 70, 30], S: [245, 190, 150], C: [255, 215, 40], L: [70, 100, 220], B: [200, 60, 60] };
const DOG = ['.........DDDD..', '........EDDKDD.', '........EDDDDDN', '.DDDDDDDEDDDDD.', 'DDDDDDDDDDDPP..', 'DDDDDDDDDD.PP..', 'D.DDDDDDDDDDD..'];
const DOGP = { D: [225, 155, 80], E: [150, 90, 45], K: [20, 10, 0], N: [120, 60, 50], P: [255, 110, 130] };
const TRUCK = ['....RRRR......', '...RGGRGG.....', '...RGGRGGR....', 'RRRRRRRRRRRRR.', 'RRRRRRRRRRRRRY', '.KTK.....KTK..'];
const TRUCKP = { R: [225, 45, 40], G: [130, 200, 240], K: [60, 60, 60], T: [185, 185, 185], Y: [255, 230, 120] };

function balloon(x, y) {
  const c = [[235, 40, 40], [255, 205, 40], [40, 130, 255]];
  for (let j = -5; j <= 6; j++) {
    const w = j <= 1 ? Math.round(Math.sqrt(30 - j * j)) : 5 - (j - 1);
    for (let i = -w; i <= w; i++) px(x + i, y + j, c[Math.min(2, Math.floor(Math.abs(i) / Math.max(1, w) * 2.6))]);
  }
  px(x - 1, y + 7, [150, 150, 150]); px(x + 1, y + 7, [150, 150, 150]); rect(x - 1, y + 8, 3, 2, [180, 110, 45]);
}
function bolt(seed, x0, bottom, c) {
  let x = x0;
  for (let y = TOP + 3; y <= bottom; y++) { const s = hash(seed + y); x += s > .62 ? 1 : s < .3 ? -1 : 0; px(x, y, c); px(x + (s > .5 ? 1 : -1), y, mix([60, 60, 120], c, .55)); }
}
// two quick flickers then a fade, every `every` seconds: returns 0..1 and the strike number
function strike(t, every) {
  const n = Math.floor(t / every), a = t - n * every;
  return { n, a, k: a < .1 ? 1 : a < .18 ? .25 : a < .34 ? .9 : a < .9 ? .5 * (1 - (a - .34) / .56) : 0, bolt: a < .1 || (a > .18 && a < .36) };
}
function overcast(t, glow) {
  rect(0, 7, W, 25, [58, 62, 70]);
  const lit = (y0, y1, R, k) => { if (glow) for (let y = y0; y < y1; y++) for (let x = 24; x < 64; x++) { const d = Math.hypot(x - 46, (y - 10) * 1.4); if (d < R) add(x, y, [190, 160, 95], (1 - d / R) * k); } };
  packed(t, 7, 6, 8, 1.2, 3, [128, 130, 134], [84, 88, 96], [56, 60, 68]); lit(7, 32, 17, .75);
  packed(t, 15, 6, 8, 2, 11, [140, 142, 146], [80, 84, 92], [48, 52, 60]);  lit(12, 32, 13, .3);
  packed(t, 24, 6, 9, 3, 29, [120, 122, 126], [66, 70, 78], [40, 44, 52]);
}
function nightstorm(t, s, seed, x0, span, trees) {
  rect(0, TOP, W, H - TOP, s.k > .4 ? [10, 10, 126] : [2, 2, 28]);
  deck(t, 12, 5, 8, 3, 9, s.k > .4 ? [70, 74, 200] : NFILL, s.k > .4 ? [235, 235, 255] : NEDGE);
  if (s.bolt) bolt(s.n * seed, x0 + hash(s.n) * span, 27, [255, 255, 235]);
  if (trees) trees();
  rain(t, 20, RAINC, .4, 30);
}
function hotSky(t) { sky([92, 20, 0], [110, 50, 0]); }

// ---- weather --------------------------------------------------------------
export const S = {
  balloon(t) {
    sky(...DAY); sun(63, 7, 9, t);
    drift(PUFF.sml, 9, 1.2, 14, 90, t, DP);
    treeline(PINE, PINE_HI, .8);
    balloon(mod(t * 3 + 18, 84) - 10, 14 + Math.round(Math.sin(t * .7) * 2));
  },
  wildflowers(t) {
    sky(...DAY); sun(63, 7, 9, t); grass(t, [10, 80, 20], [30, 150, 40]);
    const c = [[235, 60, 70], [255, 210, 50], [90, 110, 255], [255, 130, 210], [255, 130, 30]];
    for (let i = 0; i < 16; i++) {
      const x = 1 + i * 4, h = 2 + Math.floor(hash(i + 4) * 3), s = Math.round(Math.sin(t * 1.2 + i * .5) * .6), y = 30 - h;
      for (let j = 0; j < h; j++) px(x, 30 - j, [25, 130, 35]);
      const f = c[i % 5]; px(x + s, y - 1, f); px(x + s - 1, y, f); px(x + s + 1, y, f); px(x + s, y + 1, f); px(x + s, y, i % 5 === 1 ? [150, 80, 20] : [255, 235, 120]);
    }
    [[{ A: [255, 140, 20], B: [255, 215, 80], K: [90, 50, 20] }, 0, 3.4], [{ A: [70, 160, 255], B: [200, 230, 255], K: [60, 60, 110] }, 40, -2.7]].forEach(([p, ph, v], i) => {
      const x = mod(ph + t * v, 76) - 6, y = 13 + i * 6 + Math.sin(t * 1.1 + i * 2) * 5 + Math.sin(t * 2.7 + i) * 2;
      spr(FLY[Math.floor(t * 6 + i) % 2], x, y, p);
    });
  },
  hawk(t) {
    sky(...DAY); sun(63, 7, 9, t); treeline(PINE, PINE_HI, 1.25);
    const a = t * .7, x = 28 + Math.cos(a) * 24, y = 11 + Math.sin(a) * 3;
    spr(HAWK[Math.sin(t * .9) > .8 ? Math.floor(t * 6) % 2 : 0], x - 4, y - 1, HAWKP);
  },
  lake(t) {
    sky(...DAY); sun(63, 7, 9, t);
    TREES.forEach(([x, h]) => pine(x, 25, Math.round(h * .55), PINE, PINE_HI));
    rect(0, 26, W, 6, [0, 38, 110]);
    for (let i = 0; i < 22; i++) { const y = 26 + i % 6, x = mod(hash(i) * 64 + Math.sin(t * .8 + i) * 2, 64); if (Math.sin(t * 2 + i * 1.7) > 0) { px(x, y, [70, 160, 235]); px(x + 1, y, [70, 160, 235]); } }
    const cyc = 7, n = Math.floor(t / cyc), a = (t % cyc) / 1.5, x0 = [4, 26, 44][n % 3];
    if (a < 1) {
      const x = x0 + a * 14, y = 28 - Math.sin(a * Math.PI) * 13, up = a < .5;
      spr(up ? ['...GG', '.GGW.', 'GGW..', 'G....'] : ['G....', 'GGW..', '.GGW.', '...GG'], x - 2, y - 2, { G: [130, 220, 120], W: [235, 245, 220] });
    }
    ripple(x0 - 1, 28, (t % cyc) / .9, [200, 230, 255]); ripple(x0 + 14, 28, (t % cyc - 1.4) / 1, [200, 230, 255]);
  },

  fireflies(t) {
    sky(...NIGHT); stars(t, 14, 5); moon(5, 11, 3); treeline(NPINE, [6, 60, 30], .7); grass(t, [0, 36, 14], [10, 120, 50]);
    for (let i = 0; i < 12; i++) {
      const k = Math.max(0, Math.sin(t * (.7 + hash(i) * .6) + i * 1.9)), x = mod(hash(i + 3) * 64 + Math.sin(t * .4 + i) * 6 + t * (hash(i) - .5), 64), y = 11 + hash(i + 8) * 18 + Math.sin(t * .7 + i * 2) * 2.5;
      if (k > .15) { const X = Math.round(x), Y = Math.round(y); [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([a, b]) => add(X + a, Y + b, [130, 150, 10], k * .6)); px(X, Y, mix([60, 70, 0], [235, 255, 70], k)); }
    }
  },
  armadillo(t) {
    sky(...NIGHT); stars(t, 18, 2); moon(5, 11, 3); grass(t, [0, 36, 14], [10, 120, 50], 31);
    const w = t % 16, stop = w > 5.5 && w < 8, d = stop ? 5.5 : w > 8 ? w - 2.5 : w, x = d * 6.4 - 13, step = !stop && Math.floor(t * 6) % 2;
    spr(DILLO, x, 26 + (stop && Math.floor(t * 4) % 2 ? 1 : 0), DILLOP);
    (step ? [2, 5, 8] : [3, 6, 7]).forEach(i => px(x + i, 31, DILLOP.T));
  },
  owl(t) {
    sky(...NIGHT); stars(t, 16, 8); moon(56, 11, 3);
    rect(0, 7, 1, 25, [95, 55, 25]); rect(0, 15, 11, 1, [135, 80, 35]); px(9, 14, [135, 80, 35]);
    for (let i = 0; i < 4; i++) { px(8 + i, 16 + i % 2, [15, 125, 55]); px(1 + i * 2, 16, [15, 125, 55]); px(1, 19 + i * 3, NPINE_HI); px(2, 20 + i * 3, NPINE_HI); }
    const b = mod(t, 4.2) < .18 || mod(t, 9) < .15, look = Math.floor(t / 3) % 3;
    const eye = b ? [120, 75, 35] : [255, 215, 40];
    spr(OWL, 1, 7, { B: [165, 105, 50], D: [120, 72, 32], C: [225, 175, 110], O: [255, 150, 40], Y: eye });
    if (!b) { const o = look === 1 ? 1 : 0; px(2 + o, 9, [0, 0, 0]); px(5 + o, 9, [0, 0, 0]); }
    treeline(NPINE, [6, 60, 30], .6);
  },
  meteor(t) {
    sky(...NIGHT); stars(t, 24, 14); moon(5, 11, 3); treeline(NPINE, NPINE_HI, 1.05);
    const c = 5.5, n = Math.floor(t / c), a = (t % c) / .9;
    if (a < 1.25) for (let i = 0; i < 13; i++) { const q = a * 44 - i; if (q > 0 && q < 44) { const k = 1 - i / 13; px(14 + hash(n) * 26 + q * .85, 7 + q * .42, [255 * k, 255 * k, 255 * Math.min(1, k + .15)]); } }
  },

  puffs(t) {
    sky(...DAY); sun(53, 12, 6, t);
    drift(PUFF.big, 8, 2.6, 38, 100, t, DP); drift(PUFF.sml, 23, 1.7, 14, 80, t, DP);
  },
  flock(t) {
    sky(...DAY); sun(53, 12, 6, t);
    drift(PUFF.mid, 9, 2, 20, 92, t, DP); drift(PUFF.sml, 25, 1.4, 60, 80, t, DP);
    const x = mod(t * 7, 96) - 12;
    [[0, 0], [-4, -2], [-4, 2], [-8, -4], [-8, 4]].forEach(([a, b], i) => {
      const f = Math.floor(t * 4 + i * .7) % 2, X = x + a * 1.2, Y = 16 + b + Math.sin(t * .8) * 2, c = [240, 200, 150];
      px(X, Y, c); px(X - 1, Y + (f ? -1 : 0), c); px(X + 1, Y + (f ? -1 : 0), c);
    });
  },
  moonpeek(t) { // a big moon that the clouds keep hiding
    sky(...NIGHT); stars(t, 22, 21); moon(47, 14, 6);
    [[1, -3], [-2, 1], [3, 2]].forEach(([a, b]) => { px(47 + a, 14 + b, [170, 170, 125]); px(48 + a, 14 + b, [170, 170, 125]); });
    drift(PUFF.huge, 12, 3.2, 40, 120, t, NP); drift(PUFF.big, 8, 2.1, 96, 120, t, NP); drift(PUFF.mid, 24, 2.6, 18, 90, t, NP);
  },
  greylid(t) { overcast(t, false); },
  dimglow(t) { overcast(t, true); },
  nightlid(t) { // a sleeping street under a low deck of cloud
    sky(...NIGHT); deck(t, 15, 6, 9, 1.4, 5, NFILL, NEDGE); deck(t, 10, 5, 8, 2.4, 23, [22, 26, 124], [100, 110, 215]);
    [[2, 8], [17, 7], [35, 9], [51, 8]].forEach(([x, w], i) => {
      const h = 5 + i % 2; for (let j = 0; j < 3; j++) rect(x - 1 + j, 31 - h - j, w + 2 - j * 2, 1, [170, 50, 40]);
      rect(x, 32 - h, w, h, [70, 60, 130]);
      for (let k = 0; k < 2; k++) { const on = hash(Math.floor(t / 7 + hash(i * 2 + k) * 7) * 13 + i * 5 + k) > .35; rect(x + 1 + k * (w - 4), 33 - h + 1, 2, 2, on ? [255, 205, 80] : [30, 30, 60]); }
    });
    const x = mod(t * 14, 150) - 20; rect(x, 30, 5, 1, [230, 60, 50]); rect(x + 1, 29, 3, 1, [230, 60, 50]); px(x + 5, 30, [255, 240, 150]); px(x + 7, 30, [200, 180, 90]); px(x + 9, 30, [150, 130, 60]); px(x, 31, [130, 130, 130]); px(x + 4, 31, [130, 130, 130]);
  },

  puddles(t) {
    sky([14, 20, 34], [8, 14, 28]); deck(t, 11, 5, 8, 2, 7, [48, 52, 64], [128, 134, 150]);
    rain(t, 26, RAINC, .2, 30); rect(0, 29, W, 3, N([16, 34, 70], [0, 50, 130]));
    for (let i = 0; i < 9; i++) { const c = 1.1 + hash(i) * .8, n = Math.floor((t + i) / c); ripple(Math.floor(hash(n * 5 + i) * 62), 29 + (i + n) % 3, ((t + i) % c) / .8, [170, 210, 255]); }
  },
  frog(t) {
    sky([14, 20, 34], [8, 14, 28]); deck(t, 11, 5, 8, 2, 7, [48, 52, 64], [128, 134, 150]);
    rain(t, 22, RAINC, .2, 30); rect(0, 30, W, 2, N([16, 40, 60], [0, 50, 130]));
    for (let i = 0; i < 8; i++) px(4 + i * 8 + (i % 3), 30, [30, 130, 50]);
    const hop = 1.5, n = Math.floor(t / hop), a = (t % hop) / hop, x0 = mod(n * 11, 88) - 12, j = Math.max(0, (a - .45) / .55);
    if (j === 0) { spr(FROG, x0, 27 - (a > .38 ? -1 : 0), FROGP); ripple(x0 + 3, 31, a / .4, [170, 210, 255]); }
    else spr(FROGJ, x0 + j * 11, 26 - Math.sin(j * Math.PI) * 13, FROGP);
  },
  umbrella(t) {
    sky([14, 20, 34], [8, 14, 28]); deck(t, 11, 5, 8, 2, 7, [48, 52, 64], [128, 134, 150]);
    rain(t, 30, RAINC, .45, 30); rect(0, 30, W, 2, N([38, 44, 56], [50, 50, 125]));
    const x = mod(t * 11, 110) - 12, f = Math.floor(t * 8) % 3, y = 18 - (f === 0 ? 1 : 0);
    spr(UMB, x, y, UMBP); spr(LEGS[f], x, y + 9, UMBP);
    if (f === 1) { px(x - 1, 30, [170, 210, 255]); px(x + 4, 29, [170, 210, 255]); }
  },

  treeflash(t) {
    const s = strike(t, 5); if (nite) return nightstorm(t, s, 31, 10, 44, () => treeline(s.k > .4 ? [0, 0, 0] : [0, 30, 16], s.k > .4 ? [0, 0, 0] : [8, 120, 55], 1.35)); sky(mix([6, 4, 18], [62, 62, 118], s.k), mix([8, 6, 20], [88, 88, 145], s.k));
    deck(t, 12, 5, 8, 3, 9, mix([28, 28, 42], [80, 80, 120], s.k), mix([116, 116, 140], [200, 200, 235], s.k));
    if (s.bolt) bolt(s.n * 31, 10 + hash(s.n) * 44, 26, [255, 255, 235]);
    treeline(s.k > .2 ? [0, 0, 0] : [0, 30, 16], s.k > .2 ? [0, 0, 0] : [8, 116, 55], 1.35); rain(t, 20, RAINC, .5);
  },
  scaredog(t) {
    const s = strike(t, 6);
    if (nite) nightstorm(t, s, 17, 34, 24);
    else {
      sky(mix([6, 4, 18], [80, 80, 135], s.k), mix([8, 6, 20], [80, 80, 130], s.k));
      deck(t, 12, 5, 8, 3, 9, mix([28, 28, 42], [80, 80, 120], s.k), mix([116, 116, 140], [200, 200, 235], s.k));
      if (s.bolt) bolt(s.n * 17, 34 + hash(s.n) * 24, 27, [255, 255, 235]);
      rain(t, 20, RAINC, .4, 30);
    } rect(0, 30, W, 2, N([10, 60, 24], [0, 118, 40]));
    for (let j = 0; j < 6; j++) rect(7 - j - 1, 17 + j, 3 + j * 2, 1, [215, 50, 40]);
    rect(1, 23, 14, 8, N([165, 100, 50], [170, 120, 40])); rect(4, 24, 8, 7, [0, 0, 0]);
    const hide = s.a < 2.2, y = hide ? 27 + (Math.floor(t * 14) % 2 && s.a < 1.6 ? 1 : 0) : 25;
    if (hide) { px(6, y, [255, 255, 255]); px(9, y, [255, 255, 255]); }
    else { spr(['E.DD.E', 'EDDDDE', 'DKDDKD', 'DDNNDD', '.DDDD.', '.DDDD.'], 5, y, { ...DOGP, N: [90, 40, 30] }); }
  },
  rumble(t) { // lightning inside the clouds: whole billows light up, the way a far storm looks
    rect(0, 7, W, 25, [2, 2, 28]);
    const lit = (x, k) => { const n = Math.floor(t / 3.7 + k * .5), a = mod(t / 3.7 + k * .5, 1) * 3.7, on = a < .12 || (a > .22 && a < .5) || (a > .62 && a < .72); return on && Math.abs(x - hash(n * 7 + k) * 64) < 7 + hash(n + k * 3) * 6; };
    const billow = (bottom, r, gap, speed, seed, k) => { const s = t * speed; deck(t, bottom, r, gap, speed, seed, NFILL, NEDGE);
      const old = F.slice(); deck(t, bottom, r, gap, speed, seed, [125, 130, 235], [255, 255, 255]);
      for (let x = 0; x < W; x++) { const mid = (Math.floor((x + s) / gap) + .5) * gap - s; if (!lit(mid, k)) for (let y = TOP; y < H; y++) { const i = (y * W + x) * 3; F[i] = old[i]; F[i + 1] = old[i + 1]; F[i + 2] = old[i + 2]; } } };
    billow(20, 8, 12, 1, 5, 0); billow(13, 6, 9, 1.8, 9, 1);
    treeline([0, 30, 16], [8, 120, 55], 1); rain(t, 16, RAINC, .2);
  },

  egg(t) {
    hotSky(t); sun(63, 7, 11, t); rect(0, 28, W, 4, [92, 88, 84]); [12, 34, 56].forEach(x => rect(x, 28, 1, 4, [52, 48, 46]));
    const a = t % 11, x = 23;
    if (a < .9) { const y = 5 + a * a * 27; rect(x - 1, y - 2, 3, 4, [250, 245, 230]); px(x, y - 3, [250, 245, 230]); }
    else {
      const g = Math.min(1, (a - .9) / 1.1), r = 2 + g * 8;
      for (let i = -r; i <= r; i++) { const k = Math.abs(i) / r, brown = a > 5 && k > .8; px(x + i, 29, k < .85 ? [250, 248, 235] : null); px(x + i, 30, brown ? [190, 120, 40] : [250, 248, 235]); if (k < .7) px(x + i, 31, brown ? [190, 120, 40] : [225, 222, 205]); }
      rect(x - 2, 28, 5, 2, [255, 185, 20]); rect(x - 1, 27, 3, 1, [255, 205, 50]); px(x - 1, 28, [255, 245, 170]);
      if (a > 2) for (let i = 0; i < 4; i++) { const q = mod(t * 1.6 + i * .7, 1); if (q < .5) px(x - 7 + i * 4 + (i > 1 ? 2 : 0), 30 - (q > .25 ? 1 : 0), [255, 255, 255]); }
      if (a > 2.5) for (let i = 0; i < 3; i++) { const y = 26 - mod(t * 4 + i * 5, 15); px(x - 5 + i * 5 + Math.sin(y * .8 + i) * 1.4, y, [205, 170, 140]); }
    }
  },
  meltsun(t) {
    hotSky(t); const cx = 49, cy = 11, L = [[-6, 9, 0], [-3, 13, 2.2], [1, 10, 4.1], [4, 14, 1.2], [7, 8, 3]];
    rect(0, 31, W, 1, [120, 60, 10]);
    const p = 8 + Math.sin(t * .4) * 3; rect(cx - p, 30, p * 2 + 1, 1, [255, 170, 20]); rect(cx - p - 2, 31, p * 2 + 5, 1, [255, 130, 0]);
    L.forEach(([dx, len, ph]) => { const l = len * (.5 + .5 * Math.sin(t * .5 + ph)); rect(cx + dx, cy + 3, 2, 3 + l, [255, 165, 15]); const d = mod(t * .5 + ph, 1.6); if (d < 1) { const y = cy + 9 + d * d * 17; rect(cx + dx, y, 2, 2, [255, 200, 50]); } });
    sun(cx, cy, 8, t * 3);
    const b = mod(t, 3.5) < .2; [-3, 3].forEach(i => { px(cx + i, cy - 1, [110, 40, 0]); if (!b) px(cx + i, cy - 2, [110, 40, 0]); });
    rect(cx - 1, cy, 3, 1, [110, 40, 0]); px(cx - 2, cy + 1, [110, 40, 0]); px(cx + 2, cy + 1, [110, 40, 0]);
    const s = mod(t * 5, 11); px(cx - 7, cy - 5 + s, [140, 215, 255]); px(cx - 7, cy - 4 + s, [90, 180, 255]);
  },
  shadedog(t) {
    hotSky(t); sun(63, 7, 11, t); rect(0, 30, W, 2, [104, 74, 18]); rect(0, 30, 36, 2, [46, 32, 10]);
    rect(5, 12, 3, 19, [130, 78, 35]);
    disc(6, 9, 6, (x, y) => (x + y * 2 + 30) % 5 === 0 ? [50, 160, 45] : [14, 92, 28]); disc(15, 8, 4, (x, y) => (x * 2 + y + 30) % 5 === 0 ? [50, 160, 45] : [14, 92, 28]);
    const pant = Math.floor(t * 4) % 2, art = DOG.map((r, i) => i === 5 && pant ? r.replace('PP', '..') : i === 6 && !pant ? 'D.DDDDDDDDDPP..' : r);
    spr(art, 20, 25, DOGP); if (mod(t, 6) < .8) px(19, 27 + Math.floor(t * 8) % 2, DOGP.D); else px(19, 30, DOGP.D);
    const fy = Math.sin(t * 3); px(33 + Math.sin(t * 1.7) * 5, 21 + fy * 2, [190, 190, 190]);
  },
  mirage(t) {
    hotSky(t); sun(32, 13, 9, t); rect(0, 26, W, 1, [150, 90, 20]); rect(0, 27, W, 5, [58, 48, 48]);
    for (let i = 0; i < 8; i++) rect(i * 9 - 4, 31, 4, 1, [235, 200, 60]);
    const x = mod(t * 9, 100) - 15; spr(TRUCK, x, 25, TRUCKP);
    const G = F.slice();
    for (let y = 17; y < 30; y++) { const s = Math.round(Math.sin(t * 5 + y * 1.1) * 1.25 * (1 - Math.abs(y - 24) / 9)); for (let q = 0; q < W; q++) { const i = (y * W + q) * 3, j = (y * W + mod(q + s, W)) * 3; F[i] = G[j]; F[i + 1] = G[j + 1]; F[i + 2] = G[j + 2]; } }
    for (let i = 0; i < 5; i++) { const q = 6 + i * 13 + Math.sin(t * 3 + i) * 2; rect(q, 27, 6, 1, [150, 190, 220]); }
  },
};

// ---- text in the clock's own font ----------------------------------------
function text(f, x, base, c, s) {
  for (const ch of s) {
    const g = FONTS[f][ch]; if (!g) continue; const [dw, w, h, xo, yo, rows] = g;
    rows.forEach((v, r) => { for (let i = 0; i < w; i++) if (v >> (w - 1 - i) & 1) px(x + i + xo, base - h - yo + r, c); });
    x += dw;
  }
}

// ---- more weather and visitors ---------------------------------------------
const SNOWC = [225, 225, 225];
function flakes(t, n, slant = 0, sp = 5) { for (let i = 0; i < n; i++) px(mod(hash(i) * 64 + Math.sin(t + i) * 2 + slant * t, 64), 7 + mod(hash(i + 40) * 25 + t * (sp + hash(i + 9) * 3), 25), SNOWC); }
function guy(x, y, coat, f, arms) {
  px(x, y, [245, 190, 150]); px(x + 1, y, [245, 190, 150]); rect(x, y - 1, 2, 1, coat); rect(x, y + 1, 2, 3, coat);
  if (arms) { px(x - 1, y + (f ? 0 : 1), coat); px(x + 2, y + (f ? 0 : 1), coat); px(x - 2, y - (f ? 1 : 0), coat); px(x + 3, y - (f ? 1 : 0), coat); } else { px(x + 2, y + 1, coat); px(x + 3, y, coat); }
  const L = [120, 130, 220]; if (f) { px(x, y + 4, L); px(x - 1, y + 5, L); px(x + 2, y + 4, L); px(x + 2, y + 5, L); } else { px(x, y + 4, L); px(x, y + 5, L); px(x + 1, y + 4, L); px(x + 1, y + 5, L); }
}
function snowman(x, y) {
  disc(x, y, 2, [235, 235, 235]); disc(x, y - 4, 1, [235, 235, 235]);
  rect(x - 1, y - 7, 3, 1, [150, 60, 200]); rect(x - 2, y - 6, 5, 1, [150, 60, 200]);
  px(x + 1, y - 4, [255, 130, 20]); px(x + 2, y - 4, [255, 130, 20]); px(x - 1, y - 4, [0, 0, 0]);
  rect(x - 1, y - 2, 3, 1, [235, 40, 40]); px(x - 3, y - 1, [170, 110, 50]); px(x - 4, y - 2, [170, 110, 50]); px(x + 3, y - 1, [170, 110, 50]); px(x + 4, y - 2, [170, 110, 50]);
}
const CAR = ['...BBBB....', '..BWWBWB...', 'BBBBBBBBBBB', 'BBBBBBBBBBY', '.KK.....KK.'], CARP = { B: [60, 130, 255], W: [190, 220, 235], Y: [255, 235, 130], K: [130, 130, 130] };
const POSSUM = ['..........EE.', '..GGGGGG.WWW.', '.GGGGGGGGWKWW', 'TGGGGGGGGWWWN', 'T.GGGGGGG.W..', 'T..P..P.P....'], POSSUM2 = POSSUM.slice(0, 5).concat('T.P..P.P.....');
const POSSUMP = { G: [150, 150, 150], W: [235, 235, 225], E: [235, 140, 150], K: [0, 0, 0], N: [255, 120, 140], T: [240, 150, 150], P: [240, 150, 150] };
Object.assign(S, {
  fogpines(t) {
    sky([46, 50, 54], [70, 74, 78]);
    [[.55, 26, .13, 0], [.95, 29, .17, 2], [1.35, 32, .21, 4]].forEach(([k, base, sp, ph], row) => {
      const v = .2 + .8 * (.5 + .5 * Math.sin(t * sp * 2.2 + ph)), c = mix(N([62, 66, 70], [0, 0, 24]), N([12, 60, 34], [0, 30, 14]), v), hi = mix(N([66, 70, 74], [0, 40, 60]), N([40, 150, 75], [30, 190, 90]), v);
      TREES.forEach(([x, h]) => pine(x + row * 3 - 2, base, Math.round(h * k), c, hi));
    });
    for (let y = 9; y < 32; y += 6) for (let x = 0; x < 64; x++) { const g = Math.sin(x * .13 + t * .5 + y) + Math.sin(x * .07 - t * .3 + y * 2); if (g > N(.5, .2)) { px(x, y, N([130, 134, 136], [125, 130, 170])); px(x, y + 1, N([112, 112, 112], [60, 64, 135])); } }
  },
  foglights(t) {
    sky([46, 50, 54], [66, 70, 74]); rect(0, 30, W, 2, N([40, 40, 42], [40, 40, 120]));
    const a = mod(t, 9) / 9, r = Math.round(a * a * 5), cx = 32, y = 28 - Math.round((1 - a) * 6), gap = 2 + a * a * 13;
    for (const s of [-1, 1]) { const X = Math.round(cx + s * gap); for (let j = -r - 4; j <= r + 4; j++) for (let i = -r - 5; i <= r + 5; i++) { const d = Math.hypot(i, j); if (d < r + 5) add(X + i, y + j, [190, 180, 120], (1 - d / (r + 5)) * Math.min(1, a * 2.2) * .9); } if (a > .12) disc(X, y, Math.max(0, r - 2), [255, 250, 200]); }
    for (let q = 9; q < 30; q += 7) for (let x = 0; x < 64; x++) if (Math.sin(x * .12 + t * .6 + q) + Math.sin(x * .05 - t * .25 + q) > N(.7, .3)) px(x, q, N([135, 138, 140], [90, 95, 160]));
  },
  leaves(t) {
    sky(...DAY); drift(PUFF.mid, 8, 12, 5, 90, t, DP); drift(PUFF.sml, 11, 9, 50, 84, t, DP);
    const l = Math.round(Math.sin(t * 5) + 1.5); rect(3, 21, 2, 11, [135, 85, 40]);
    for (let j = 0; j < 8; j++) rect(1 + Math.round((8 - j) * l * .35), 14 + j, 7 - Math.abs(j - 4), 1, j % 3 ? [205, 90, 25] : [240, 160, 40]);
    grass(t * 4, [10, 80, 20], [30, 150, 40]); const C = [[245, 120, 25], [255, 195, 50], [215, 60, 35], [190, 120, 50]];
    for (let i = 0; i < 13; i++) { const x = mod(hash(i) * 70 + t * (22 + hash(i + 3) * 16), 70) - 3, y = 10 + hash(i + 7) * 19 + Math.sin(t * 4 + i * 2) * 2.5, f = Math.floor(t * 9 + i) % 2; px(x, y, C[i % 4]); px(x + 1, y + (f ? 1 : 0), C[i % 4]); px(x + (f ? 0 : 1), y + 1, C[i % 4]); }
  },
  hat(t) {
    sky(...DAY); drift(PUFF.mid, 8, 12, 5, 90, t, DP); grass(t * 4, [10, 80, 20], [30, 150, 40], 31);
    for (let i = 0; i < 6; i++) { const x = mod(i * 23 + t * 34, 90) - 12, y = 9 + hash(i) * 18; rect(x, y, 6, 1, [120, 150, 190]); }
    const x = mod(t * 9, 104) - 24, h = Math.abs(Math.sin(t * 2.4)) * 10, k = Math.floor(t * 5) % 4;
    const HAT = [['..HHH..', '..RRR..', 'HHHHHHH'], ['H...', 'HRHH', 'HRHH', 'H...'], ['HHHHHHH', '..RRR..', '..HHH..'], ['...H', 'HHRH', 'HHRH', '...H']][k];
    spr(HAT, x + 15, 27 - h, { H: [225, 170, 90], R: [200, 50, 40] }); guy(x, 25, [240, 70, 60], Math.floor(t * 7) % 2, false);
  },
  frost(t) {
    sky([0, 12, 60], [0, 30, 84]); const g = Math.min(1, mod(t, 14) / 9) * (mod(t, 14) > 12.5 ? (14 - mod(t, 14)) / 1.5 : 1);
    for (let y = TOP; y < H; y++) for (let x = 0; x < W; x++) {
      const e = Math.min(x, 63 - x) * .9, v = Math.min(y - 7, 31 - y) * 1.5, d = Math.min(e, v) + Math.hypot(e, v) * .12, m = g * (4 + hash(Math.floor(x / 2) * 7 + y) * 7);
      if (d < m) px(x, y, (x + y) % 3 === 0 || (x - y) % 4 === 0 ? [225, 240, 255] : [70, 104, 110]);
    }
    for (let i = 0; i < 5; i++) if (Math.sin(t * 3 + i * 2) > .8) px(hash(i + Math.floor(t / 2)) * 64, 8 + (i % 2) * 22, [255, 255, 255]);
  },
  chimney(t) {
    sky(...NIGHT); stars(t, 16, 31); moon(5, 11, 3); rect(0, 30, W, 2, [118, 120, 120]);
    for (let j = 0; j < 5; j++) rect(47 - j, 19 + j, 9 + j * 2, 1, [190, 70, 45]); rect(45, 24, 13, 6, [135, 80, 40]); rect(54, 15, 3, 5, [160, 90, 70]);
    const w = [255, 190 + 30 * Math.sin(t * 6), 60]; rect(47, 25, 3, 3, w); rect(53, 25, 3, 5, [70, 38, 16]);
    for (let i = 0; i < 9; i++) { const a = mod(t * .35 + i / 9, 1), x = 55 - a * 30 + Math.sin(a * 9 + t) * 1.5, y = 14 - a * 6, v = 190 - a * 75; rect(x, y, a > .35 ? 2 : 1, a > .6 ? 2 : 1, [v, v, v]); }
    pine(38, 30, 8, NPINE, NPINE_HI); pine(62, 30, 10, NPINE, NPINE_HI);
  },
  icicles(t) {
    sky([14, 24, 44], [10, 18, 36]); rect(0, 7, W, 1, [220, 235, 245]);
    for (let i = 0; i < 13; i++) { const x = 1 + i * 5, len = 3 + hash(i + 2) * 9 * (.75 + .25 * Math.sin(t * .3 + i)); for (let j = 0; j < len; j++) { const w = j < len * .35 ? 1 : 0; for (let q = -w; q <= w; q++) px(x + q, 8 + j, q < 0 || (!w && j % 3 === 0) ? [240, 250, 255] : [105, 185, 235]); }
      const c = 2.5 + hash(i) * 4, a = mod(t + i * 1.3, c); if (a < 1.1) px(x, 8 + len + a * a * 20, [140, 210, 255]); }
    for (let i = 0; i < 16; i++) { const y = 7 + mod(hash(i) * 25 + t * 24, 24), x = mod(hash(i + 5) * 64 - y * .4, 64); px(x, y, [170, 190, 200]); }
    rect(0, 31, W, 1, [130, 170, 185]);
  },
  slider(t) {
    sky([14, 24, 44], [10, 18, 36]); deck(t, 11, 5, 8, 2, 7, [48, 52, 64], [128, 134, 150]); rect(0, 29, W, 3, N([60, 86, 100], [0, 50, 130])); for (let i = 0; i < 9; i++) rect(i * 8 - 1, 29 + i % 3, 4, 1, [150, 200, 215]);
    for (let i = 0; i < 18; i++) { const y = 10 + mod(hash(i) * 25 + t * 24, 20); px(mod(hash(i + 5) * 64 - y * .4, 64), y, [175, 190, 195]); }
    const q = mod(t, 9), x = q * 11 - 14, spin = q > 1.5 && q < 5, f = spin && Math.floor(q * 3) % 2; spr(CAR, x, 25 + (spin ? Math.round(Math.sin(q * 6)) : 0), CARP, f);
    if (spin) for (let i = 0; i < 4; i++) px(x + (f ? 13 : -2) + i % 2, 28 - i, [235, 245, 255]);
  },
  snowman(t) { sky([18, 24, 44], [28, 34, 52]); flakes(t, 34); rect(0, 30, W, 2, [215, 215, 215]); pine(4, 30, 10, [10, 70, 40], SNOWC); pine(60, 30, 9, [10, 70, 40], SNOWC); snowman(30, 28); if (mod(t, 5) < 1.4) { rect(33, 24 - Math.round(Math.abs(Math.sin(t * 7)) * 1), 1, 2, [170, 110, 50]); } },
  snowpanic(t) {
    sky([18, 24, 44], [28, 34, 52]); flakes(t, 30); rect(0, 31, W, 1, [215, 215, 215]); const f = Math.floor(t * 7) % 2;
    guy(mod(t * 16, 84) - 8, 25, [240, 60, 60], f, true); guy(72 - mod(t * 13 + 30, 86), 25, [60, 220, 90], 1 - f, true); guy(31, 25 - Math.round(Math.abs(Math.sin(t * 5)) * 3), [255, 200, 40], f, true);
    const s = mod(t * .9, 2); if (s < 1) disc(36 + s * 22, 24 - Math.sin(s * Math.PI) * 13, 0, [255, 255, 255]);
  },
  tornado(t) {
    sky([10, 22, 8], [24, 34, 8]); deck(t, 12, 5, 8, 9, 9, [36, 42, 32], [122, 130, 114]);
    const cx = 32 + Math.sin(t * .35) * 21;
    for (let y = 9; y < 31; y++) { const k = (y - 9) / 21, w = 11 * (1 - k) ** 1.4 + 1.2, x = cx + Math.sin(t * 2.2 + k * 4) * k * 3.5; for (let i = -Math.round(w); i <= w; i++) px(x + i, y, mod(i + y * 2 - t * 16, 7) < 2.4 ? [235, 235, 225] : [122, 122, 116]); }
    const b = cx + Math.sin(t * 2.2 + 4) * 3.5; for (let i = 0; i < 14; i++) { const a = t * 5 + i * 1.7, r = 3 + hash(i) * 7; px(b + Math.cos(a) * r, 28 + Math.sin(a) * 2 - hash(i + 3) * 5, i % 3 ? [180, 140, 90] : [200, 200, 190]); }
    rect(0, 31, W, 1, [70, 60, 30]);
    const p = mod(t, 1.6) < .8 ? [255, 20, 10] : [120, 0, 0]; rect(0, 7, 1, 25, p); rect(63, 7, 1, 25, p); rect(0, 31, W, 1, p);
  },
  sunrise(t) {
    for (let y = 7; y < 32; y++) { const k = (y - 7) / 24; rect(0, y, W, 1, k < .5 ? mix([22, 14, 72], [104, 34, 66], k * 2) : mix([104, 34, 66], [112, 72, 20], k * 2 - 1)); }
    const y = 33 - Math.min(1, mod(t, 16) / 11) * 13; sun(31, Math.round(y), 6, t); treeline([20, 30, 22], [70, 122, 50], .75);
    const x = 70 - mod(t * 6, 84); [[0, 0], [5, 2], [9, -1]].forEach(([a, b], i) => { const f = Math.floor(t * 4 + i) % 2; px(x + a, 11 + b, [255, 200, 160]); px(x + a - 1, 10 + b + f, [255, 200, 160]); px(x + a + 1, 10 + b + f, [255, 200, 160]); });
  },
  sunset(t) {
    for (let y = 7; y < 32; y++) { const k = (y - 7) / 24; rect(0, y, W, 1, k < .5 ? mix([40, 12, 84], [112, 24, 50], k * 2) : mix([112, 24, 50], [112, 54, 6], k * 2 - 1)); }
    const y = 14 + Math.min(1, mod(t, 16) / 12) * 18; sun(31, Math.round(y), 6, t); rect(0, 27, W, 5, [34, 14, 60]);
    for (let j = 0; j < 5; j++) { const w = 6 - j + Math.sin(t * 3 + j * 2) * 2; rect(31 - w, 27 + j, w * 2 + 1, 1, j % 2 ? [225, 100, 30] : [255, 170, 40]); }
    [[2, 9], [7, 6], [57, 6], [61, 10]].forEach(([x, h]) => pine(x, 28, h, [14, 22, 18], [60, 118, 50]));
  },
  possum(t) { sky(...NIGHT); stars(t, 16, 44); moon(56, 11, 3); grass(t, [0, 36, 14], [10, 120, 50], 31); const q = mod(t, 17), faint = q > 6 && q < 9.5, x = (faint ? 6 : q > 9.5 ? q - 3.5 : q) * 6.5 - 14; if (faint) { spr(POSSUM.slice(0, 5).reverse(), x, 27, POSSUMP); if (Math.floor(t * 2) % 2) px(x + 9, 25, [255, 255, 255]); } else spr(Math.floor(t * 6) % 2 ? POSSUM : POSSUM2, x, 26, POSSUMP); },
  ufo(t) {
    sky(...NIGHT); stars(t, 20, 60); treeline(NPINE, NPINE_HI, .7); const q = mod(t, 13), x = q < 4 ? -10 + q * 10 : q < 9 ? 30 : 30 + (q - 9) ** 2 * 16, y = 9 + Math.round(Math.sin(t * 2) * .6);
    if (q > 4.6 && q < 8.6) { for (let j = y + 4; j < 31; j++) { const w = 1 + (j - y) * .28; for (let i = -Math.round(w); i <= w; i++) if ((i + j + Math.floor(t * 8)) % 2) px(x + i, j, [80, 200, 110]); } const c = Math.max(0, q - 5.6) / 3; spr(['K.K......', 'WWW.....W', 'WWWWWWWW.', '.WWKWWKW.', '.W.W.W.W.'], x - 4, 26 - c * 15, { W: [240, 240, 240], K: [120, 80, 60] }, false); }
    spr(['....GGG....', '...GGGGG...', '.SSSSSSSSS.', 'SSSSSSSSSSS'], x - 5, y - 1, { G: [120, 240, 255], S: [180, 180, 180] }); for (let i = 0; i < 4; i++) px(x - 4 + i * 3, y + 3, (i + Math.floor(t * 5)) % 2 ? [255, 60, 60] : [255, 230, 60]);
  },
  pollen(t) { sky([44, 58, 30], [84, 84, 6]); sun(63, 7, 9, t); treeline(PINE, PINE_HI, 1.1); for (let i = 0; i < 46; i++) px(mod(hash(i) * 64 + t * (2 + hash(i + 2) * 4), 64), 7 + mod(hash(i + 6) * 25 + Math.sin(t * .6 + i) * 3, 25), i % 3 ? [225, 215, 40] : [165, 155, 20]); const a = mod(t, 7); if (a < .5) for (let i = 0; i < 16; i++) px(8 + hash(i) * 10 * (1 + a * 3), 18 + hash(i + 4) * 10, [255, 245, 90]); },
  bluebonnets(t) { sky(...DAY); sun(63, 7, 9, t); drift(PUFF.sml, 9, 1.5, 20, 90, t, DP); grass(t, [10, 80, 20], [30, 150, 40]); for (let i = 0; i < 13; i++) { const x = 2 + i * 5, h = 5 + Math.floor(hash(i + 1) * 4), s = Math.sin(t * 1.3 + i * .6); for (let j = 0; j < h; j++) { const X = x + Math.round(s * j / h); if (j < 2) px(X, 31 - j, [30, 150, 40]); else { const c = j === h - 1 ? [245, 245, 255] : j % 2 ? [70, 90, 255] : [110, 130, 255]; px(X, 31 - j, c); if (j < h - 1) { px(X - 1, 31 - j, c); px(X + 1, 31 - j, c); } } } } },
  roses(t) { sky(...DAY); sun(63, 7, 9, t); rect(0, 29, W, 3, [12, 76, 26]); const C = [[235, 25, 50], [255, 130, 170], [255, 215, 70], [250, 240, 235]]; for (let i = 0; i < 8; i++) { const x = 4 + i * 8, y = 26 - i % 2 * 2, c = C[i % 4], d = c.map(v => v * .6); rect(x, y + 2, 1, 5, [30, 140, 45]); px(x + 2, y + 4, [30, 140, 45]); disc(x, y, 2, (a, b) => (a === 0 && b === 0) || (a === 1 && b < 1) || (b === 1 && a < 0) ? d : c); } for (let i = 0; i < 6; i++) { const y = 8 + mod(hash(i) * 22 + t * 3.2, 22); px(mod(hash(i + 4) * 64 + Math.sin(t * 1.4 + i) * 4 + t * 2, 64), y, C[i % 2]); } },
});

// ---- clear-sky visitors, birthdays, New Year to St. Patrick's --------------
const say = (t, s, c, sp = 13) => text('s', Math.round(64 - mod(t * sp, s.length * 4 + 72)), 12, c, s);
const PARTY = [[255, 60, 80], [255, 205, 50], [60, 220, 110], [70, 150, 255], [235, 90, 235]];
function confetti(t, n, sp = 6) { for (let i = 0; i < n; i++) { const y = 7 + mod(hash(i) * 25 + t * (sp + hash(i + 8) * 4), 25); if (Math.sin(t * 6 + i) > -.6) px(mod(hash(i + 20) * 64 + Math.sin(t * 2 + i) * 2, 64), y, PARTY[i % 5]); } }
function burst(cx, cy, a, c, r = 8) {
  if (a < 0 || a > 1) return; const k = a < .6 ? 1 : 1 - (a - .6) * 1.4;
  if (a < .12) disc(cx, cy, 1, [255, 255, 235]);
  for (let i = 0; i < 16; i++) for (let j = 3; j >= 0; j--) { const q = Math.max(0, a - j * .06), d = r * Math.sqrt(q) * (i % 2 ? 1 : .6), n = i / 16 * 6.283; px(cx + Math.cos(n) * d, cy + Math.sin(n) * d * .85 + q * q * 3, j ? c.map(v => v * k * (1 - j * .16)) : mix(c, [255, 255, 255], .35 * k).map(v => v * k)); }
}
function fireworks(t, n) { for (let i = 0; i < n; i++) { const p = 2.6 + hash(i) * 1.4, q = t + i * .83, k = Math.floor(q / p), a = q - k * p, x = 5 + hash(k * 7 + i) * 54, y = 11 + hash(k * 3 + i + 5) * 8; if (a < .7) { const yy = 31 - a / .7 * (31 - y); px(x, yy, [255, 220, 150]); px(x, yy + 1, [170, 110, 40]); } else burst(x, y, (a - .7) / 1.7, PARTY[(k + i) % 5], 9 + hash(k + i) * 4); } }
const LONGH = ['.........H.....H', '.........HH...HH', '..........HHHHH.', 'BBWWBBBBBBBBKWK.', 'BBBWWBBBBBBBWWW.', 'BBBBBWWBBBB.NNN.', 'BBBBBBWBBBB.....', '.B.B....B.B.....', '.B.B....B.B.....'];
const DUCK = ['....GG.', '....GKO', 'W...GG.', 'WWWWWW.', '.WWWW..'], CHICK = ['.YK', 'YYO', 'YY.'], DUCKP = { G: [40, 190, 90], K: [0, 0, 0], O: [255, 150, 30], W: [225, 200, 165], Y: [255, 225, 60] };
const REX = ['......GGGG.', '......GKGGG', '......GGGGG', '......GGG..', 'G....GGGG..', 'GG..GGGGAA.', 'GGGGGGGG...', '.GGGGGGG...', '..GGGGG....'], REXP = { G: [90, 205, 80], K: [0, 0, 0], A: [160, 235, 130] };
const FOOT = ['..BBB...', '.BBBBB..', '.BTKTK..', '..BTT...', '.BBBBBB.', 'BBBBBBBB', 'BB.BBB.B', 'BB.BBB.B', 'B..BBB..'], FOOTP = { B: [165, 105, 55], T: [220, 170, 120], K: [0, 0, 0] };
const COY = ['.......CC', '......CC.', '.C...CCC.', '..C..CC..', '...CCCC..', '...CCCC..', 'C.CCCCC..', 'CCCC.CC..'];
const COON = ['G...G', 'GGGGG', 'GKGKG', 'KWKWK', '.WNW.'], COONP = { G: [160, 160, 165], K: [40, 40, 45], W: [240, 240, 240], N: [60, 30, 30] };
const CARD = [['..R...', '.KRR..', 'YRRRR.', '..RRRR', '...B.R'], ['..R.R.', '.KRRR.', 'YRRRRR', '..RRR.', '......']], CARDP = { R: [240, 35, 40], K: [40, 10, 10], Y: [255, 180, 40], B: [150, 90, 40] };
const hat = (x, y, c) => { px(x, y, [255, 255, 255]); rect(x - 1, y + 1, 3, 1, c); rect(x - 1, y + 2, 3, 1, c); };
const heart = (x, y, c, big) => spr(big ? ['.HH.HH.', 'HHHHHHH', 'HHHHHHH', '.HHHHH.', '..HHH..', '...H...'] : ['H.H', 'HHH', '.H.'], x, y, { H: c });
const meadow = t => { sky(...DAY); sun(63, 7, 9, t); grass(t, [10, 80, 20], [30, 150, 40]); };
const nightsky = (t, s) => { sky(...NIGHT); stars(t, 18, s); };
function city(t) {
  rect(0, 7, W, 25, [6, 6, 26]); stars(t, 12, 131);
  [[0, 9], [8, 13], [16, 7], [40, 11], [49, 15], [57, 8]].forEach(([x, h], i) => { rect(x, 32 - h, 7, h, [30, 32, 62]); for (let j = 0; j < h - 1; j += 2) for (let k = 1; k < 6; k += 2) if (hash(i * 40 + j * 7 + k) > .45) px(x + k, 33 - h + j, [225, 180, 80]); });
  rect(29, 7, 1, 25, [120, 120, 130]);
}
Object.assign(S, {
  banner(t) { sky(...DAY); drift(PUFF.sml, 22, 1.4, 20, 84, t, DP); treeline(PINE, PINE_HI, .8); const x = 74 - mod(t * 11, 150); spr(['...R.....', 'BRRRRR..R', 'BRRRRRRRR', '...R.....'], x, 8, { R: [240, 60, 50], B: [220, 220, 220] }); rect(x + 9, 10, 4, 1, [170, 170, 170]); rect(x + 13, 7, 26, 6, [240, 235, 215]); text('s', x + 16, 13, [200, 20, 30], 'HOWDY'); },
  cardinal(t) { sky(...DAY); sun(63, 7, 9, t); treeline(PINE, PINE_HI, .9); drift(PUFF.sml, 20, 1.2, 10, 84, t, DP); const q = mod(t, 12), f = Math.floor(t * 8) % 2; let x = 36, y = 8; if (q < 2) { x = 64 - q * 14; y = 8 + Math.sin(q * 3) * 1.5; } else if (q > 9.5) { x = 36 - (q - 9.5) * 18; y = 8 - Math.sin((q - 9.5) * 2); } else if (q > 4 && q < 5.2) { x = 36 - (q - 4) * 5; y = 8 - Math.abs(Math.sin((q - 4) * 5.2)); } else if (q >= 5.2) x = 30; const sit = q >= 2 && q <= 9.5; spr(CARD[sit ? 0 : f], x, y, CARDP); if (sit && mod(t, 2.4) < .7) { px(x - 2, y + 1, [255, 240, 140]); px(x - 4, y, [255, 240, 140]); px(x - 4, y + 1, [255, 240, 140]); } },
  longhorn(t) { meadow(t); for (let i = 0; i < 8; i++) { rect(3 + i * 8, 24, 1, 6, [150, 105, 60]); } rect(0, 25, W, 1, [130, 118, 100]); const x = 26 + Math.sin(t * .22) * 22, dir = Math.cos(t * .22) < 0; spr(LONGH, x - 8, 23, { H: [245, 235, 205], B: [200, 95, 40], W: [245, 230, 210], K: [30, 15, 0], N: [255, 170, 150] }, dir); px(x + (dir ? 8 : -9), 25 + Math.round(Math.sin(t * 4)) + 1, [200, 95, 40]); },
  ducks(t) { meadow(t); const x = mod(t * 6, 108) - 8; spr(DUCK, x, 26, DUCKP); px(x + 2 + Math.floor(t * 5) % 2, 31, DUCKP.O); for (let i = 0; i < 4; i++) { const late = i === 3 ? 5 + Math.sin(t * .9) * 4 : 0; spr(CHICK, x - 6 - i * 5 - late, 28 - (Math.floor(t * 6 + i) % 2), DUCKP); } },
  mow(t) { sky(...DAY); sun(63, 7, 9, t); const x = mod(t * 5, 92) - 12; rect(0, 31, W, 1, [10, 80, 20]); for (let i = 0; i < W; i++) { const h = i > x + 11 ? 3 + Math.floor(hash(i) * 3) : 1; for (let j = 0; j < h; j++) px(i, 31 - j, j === h - 1 ? [60, 190, 50] : [20, 120, 35]); } guy(x, 25, [255, 140, 40], Math.floor(t * 5) % 2, false); px(x + 4, 27, [200, 200, 200]); px(x + 5, 28, [200, 200, 200]); rect(x + 6, 28, 5, 2, [230, 40, 40]); px(x + 7, 30, [160, 160, 160]); px(x + 10, 30, [160, 160, 160]); for (let i = 0; i < 5; i++) px(x + 5 - hash(i + Math.floor(t * 9)) * 7, 29 - hash(i * 3 + Math.floor(t * 9)) * 6, [90, 220, 70]); },
  train(t) { sky(...DAY); sun(63, 7, 9, t); treeline(PINE, PINE_HI, 1); rect(0, 31, W, 1, [130, 118, 110]); const x = mod(t * 13, 150) - 14; const C = [[210, 70, 40], [90, 130, 200], [200, 160, 60], [120, 170, 110], [170, 120, 80]]; rect(x, 25, 12, 5, [235, 130, 30]); rect(x + 1, 23, 5, 3, [235, 130, 30]); rect(x + 2, 24, 2, 1, [180, 225, 245]); rect(x, 28, 12, 1, [255, 230, 120]); px(x + 12, 27, [255, 255, 200]); for (let i = 0; i < 5; i++) { const X = x - 13 - i * 13; rect(X, 25, 11, 5, C[i]); rect(X + 11, 29, 2, 1, [130, 130, 130]); px(X + 3, 26, [235, 235, 235]); px(X + 5, 27, [235, 235, 235]); } for (let i = 0; i < 6; i++) [1, 3, 8, 10].forEach(w => px(x - i * 13 + w, 30, [120, 120, 120])); for (let i = 0; i < 5; i++) { const a = mod(t * .9 + i / 5, 1); disc(x + 8 - a * 14, 22 - a * 8, a > .5 ? 1 : 0, [150, 150, 150]); } },
  rex(t) { sky(...DAY); sun(63, 7, 9, t); treeline(PINE, PINE_HI, 1.2); const q = mod(t, 12), stop = q > 4 && q < 6.5, x = (stop ? 4 : q > 6.5 ? q - 2.5 : q) * 8 - 13, f = !stop && Math.floor(t * 4) % 2; spr(REX, x, 20 + f, REXP); (f ? [2, 6] : [3, 5]).forEach(i => { rect(x + i, 29, 1, 2, REXP.G); px(x + i + 1, 31, REXP.G); }); if (stop) { px(x + 9, 22, [255, 255, 255]); [0, 1, 2].forEach(i => { if (mod(t * 3, 3) > i) rect(x + 13 + i * 2, 20 - i, 1, 3 + i * 2, [255, 240, 150]); }); } },
  bigfoot(t) { nightsky(t, 71); moon(5, 11, 3); const q = mod(t, 16), stare = q > 6 && q < 8.5, x = (stare ? 6 : q > 8.5 ? q - 2.5 : q) * 5.5 - 9, f = !stare && Math.floor(t * 3) % 2; [[12, 10], [44, 12], [58, 8]].forEach(([a, h]) => pine(a, 31, h, NPINE, NPINE_HI)); spr(stare ? FOOT.map((r, i) => i === 2 ? '.TKTKT..' : r) : FOOT, x, 19, FOOTP); (f ? [1, 6] : [2, 4]).forEach(i => rect(x + i, 28, 2, 3, FOOTP.B)); [[25, 9], [35, 7], [3, 8]].forEach(([a, h]) => pine(a, 31, h, NPINE, NPINE_HI)); rect(0, 31, W, 1, [10, 110, 45]); },
  coyote(t) { nightsky(t, 83); moon(54, 12, 5); disc(31, 41, 13, (x, y) => y < -11 ? [20, 120, 55] : [0, 34, 16]); spr(COY, 26, 21, { C: [190, 140, 90] }); const h = mod(t, 5); if (h < 2.8) for (let i = 0; i < 3; i++) { const a = h - i * .6; if (a > 0 && a < 1.5) { const X = 36 + a * 7, Y = 20 - a * 6; px(X, Y, [225, 225, 180]); px(X + 1, Y - 1, [225, 225, 180]); px(X + 1, Y + 1, [225, 225, 180]); } } },
  raccoon(t) { nightsky(t, 91); moon(56, 11, 3); rect(0, 31, W, 1, [120, 120, 115]); const q = mod(t, 9), up = q < 1 ? q : q < 6.5 ? 1 : Math.max(0, 1 - (q - 6.5) * 3), look = Math.floor(t * 1.2) % 2; if (up > 0) spr(COON, 2 + (q > 1 && q < 6 ? look : 0), 23 - Math.round(up * 5), COONP); rect(1, 23, 8, 8, [120, 130, 140]); [2, 4, 6].forEach(x => rect(x + 1, 24, 1, 7, [165, 175, 185])); rect(0, 22 - (up > .3 ? 0 : 0), up > .3 ? 2 : 10, 1, [190, 200, 210]); if (up > .3) rect(10, 25, 1, 6, [190, 200, 210]); if (q > 2 && q < 6) { const a = mod(q, 1.3) / 1.3; px(8 + a * 16, 21 - Math.sin(a * 3.1) * 7 + a * 9, [255, 215, 60]); px(9 + a * 16, 21 - Math.sin(a * 3.1) * 7 + a * 9, [255, 215, 60]); } px(26, 30, [255, 215, 60]); px(27, 30, [255, 215, 60]); px(24, 30, [235, 90, 60]); },
  bats(t) { nightsky(t, 101); moon(52, 12, 5); treeline(NPINE, NPINE_HI, .9); for (let i = 0; i < 6; i++) { const x = mod(i * 17 + t * (6 + hash(i) * 5), 84) - 8, y = 10 + hash(i + 3) * 11 + Math.sin(t * 2.4 + i * 2) * 3; spr(Math.floor(t * 9 + i) % 2 ? ['B...B', 'BBBBB', '..B..'] : ['..B..', 'BBBBB', 'B...B'], x, y, { B: [170, 125, 215] }); } },
  launch(t) { nightsky(t, 111); treeline(NPINE, NPINE_HI, .7); const q = mod(t, 11), a = Math.max(0, q - 1.5), x = 30 + a * a * .35, y = 29 - a * a * .75; if (q < 9) { const n = Math.min(26, a * a * .75); for (let i = 0; i < n; i++) { const w = 1 + i * .06, X = 30 + (x - 30) * Math.sqrt(1 - i / 27), v = 200 - i * 3; for (let j = -w; j <= w; j++) if (hash(i + j * 9 + Math.floor(t * 4)) > .3) px(X + j, y + 4 + i, [v, v * .82, v * .7]); } if (q < 3.5) for (let i = 0; i < 20; i++) add(Math.round(20 + i), 30, [255, 170, 60], .7); spr(['.W.', 'WWW', 'WRW', 'WWW'], x - 1, y - 2, { W: [240, 240, 240], R: [220, 50, 50] }); px(x, y + 2, [255, 240, 120]); px(x, y + 3 + Math.floor(t * 12) % 2, [255, 140, 30]); } },
  windowrain(t) { rect(0, 7, W, 25, [8, 9, 14]); [[8, 13, [255, 180, 60]], [22, 26, [255, 70, 60]], [40, 11, [90, 160, 255]], [56, 24, [255, 200, 90]], [33, 20, [80, 220, 120]]].forEach(([x, y, c], i) => { for (let j = -4; j <= 4; j++) for (let k = -4; k <= 4; k++) { const d = Math.hypot(j, k); if (d < 4.4) add(x + j, y + k, c, .5 + .08 * Math.sin(t + i)); } }); for (let i = 0; i < 15; i++) { const p = 4 + hash(i) * 5, q = mod(t + hash(i + 2) * 9, p) / p, y = 7 + (q * q * .6 + q * .4) * 27, x = Math.round(hash(i + 5 + Math.floor((t + hash(i + 2) * 9) / p)) * 63); px(x, y, [205, 220, 240]); px(x, y - 1, [140, 160, 190]); px(x, y - 2, [70, 80, 105]); px(x, y - 3, [40, 46, 64]); } },
  porch(t) { nightsky(t, 121); rect(0, 7, 3, 25, [130, 90, 55]); rect(3, 8, 4, 1, [150, 150, 150]); for (let y = 9; y < 28; y++) for (let x = 0; x < 26; x++) { const d = Math.hypot(x - 6, (y - 11) * 1.1); if (d < 15) add(x, y, [210, 150, 50], (1 - d / 15) * .7); } rect(5, 9, 3, 3, [255, 235, 150]); grass(t, [0, 36, 14], [10, 120, 50], 31); for (let i = 0; i < 5; i++) { const a = t * (1.8 + hash(i)) + i * 2, r = 4 + Math.sin(t * 1.3 + i) * 3; px(7 + Math.cos(a) * r * 1.4, 11 + Math.sin(a * 1.3) * r * .8, [240, 235, 215]); } const f = Math.floor(t * 9) % 2 && mod(t, 2) < 1.2; spr(['....C.C', 'CCCCCK.', 'C.C.C..'], 42 + (f ? 1 : 0), 28, { C: [130, 190, 70], K: [230, 230, 120] }); if (f) { px(50, 26, [230, 230, 180]); px(52, 25, [230, 230, 180]); } },

  bdcake(t) { rect(0, 7, W, 25, [28, 8, 52]); confetti(t, 12, 4); say(t, greeting('cake'), [255, 215, 60]); rect(14, 28, 31, 4, [245, 235, 215]); rect(14, 28, 31, 1, [255, 90, 140]); for (let i = 0; i < 8; i++) { px(15 + i * 4, 29, [255, 90, 140]); px(17 + i * 4, 30, PARTY[i % 5]); } rect(20, 23, 19, 5, [150, 85, 45]); rect(20, 23, 19, 1, [255, 235, 235]); for (let i = 0; i < 5; i++) { const x = 21 + i * 4; rect(x, 19, 1, 4, PARTY[(i + 3) % 5]); const f = Math.sin(t * 9 + i * 2.1); px(x + (f > .75 ? 1 : 0), 17, [255, 245, 150]); px(x, 18, [255, 150, 30]); add(x - 1, 18, [255, 140, 30], .35 + f * .15); add(x + 1, 18, [255, 140, 30], .35 + f * .15); } },
  bdballoons(t) { sky([0, 60, 96], [70, 20, 84]); for (let i = 0; i < 7; i++) { const x = 4 + i * 9.5 + Math.sin(t + i) * 1.5, y = 36 - mod(t * (3 + hash(i) * 2) + hash(i + 4) * 34, 40), c = PARTY[i % 5]; disc(x, y, 2, c); px(x - 1, y - 1, [255, 255, 255]); for (let j = 3; j < 7; j++) px(x + Math.round(Math.sin(j + t * 3) * .6), y + j, [170, 170, 170]); } [...(names.balloons || 'YAY')].slice(0, 4).forEach((l, i) => { const x = 8 + i * 13 + Math.round(Math.sin(t * 1.3 + i * 1.1)), y = 9, c = PARTY[(i + 3) % 5]; rect(x - 1, y - 3, 9, 7, c.map(v => v * .75)); rect(x, y - 4, 7, 9, c.map(v => v * .75)); text('s', x + 2, y + 3, [255, 255, 255], l); }); confetti(t, 8, 5); },
  bdparade(t) { sky([18, 10, 60], [70, 14, 66]); grass(t, [10, 80, 20], [30, 150, 40], 31); say(t, greeting('parade'), PARTY[Math.floor(t * 2) % 5], 12); const x = mod(t * 7, 134) - 4, f = Math.floor(t * 5) % 2; spr(DOG, x - 14, 24 + f, DOGP); hat(x - 3, 21 + f, PARTY[0]); spr(DILLO, x - 30, 26 + (1 - f), DILLOP); hat(x - 21, 24 - f, PARTY[3]); spr(DUCK, x - 41, 25 + f, DUCKP); hat(x - 36, 22 + f, PARTY[4]); spr(FROG, x - 52, 27 - f * 2, FROGP); hat(x - 49, 24 - f * 2, PARTY[1]); for (let i = 0; i < 11; i++) if (i % 2 === Math.floor(t * 2) % 2) px(i * 6 + 2, 13 + i % 3, PARTY[i % 5]); confetti(t, 8, 5); },

  nyewait(t) { city(t); disc(29, 10, 3, (i, j) => (i * 3 + j * 5 + Math.floor(t * 4)) % 4 === 0 ? [255, 255, 255] : PARTY[mod(i + j + Math.floor(t * 2), 5)]); confetti(t, 5, 3); },
  nyefireworks(t) { city(t); fireworks(t, 5); },
  // 120 seconds, locked to the clock: fireworks in even minutes, the ball drop in odd ones,
  // so 23:59 is the drop and midnight itself needs no message from anywhere.
  nyedrop(t) {
    const q = mod(t, 120); city(t);
    if (q < 60) { fireworks(t * 1.25, 6); confetti(t, 16, 8); say(t, 'HAPPY NEW YEAR', [255, 225, 90]); return; }
    disc(29, 10 + Math.floor((q - 60) / 60 * 19), 3, (i, j) => (i * 3 + j * 5 + Math.floor(t * 8)) % 4 === 0 ? [255, 255, 255] : PARTY[mod(i + j + Math.floor(t * 4), 5)]);
    if (q >= 110) { const n = String(Math.ceil(120 - q)); [12, 48].forEach(x => text('s', x - n.length * 2, 12, [255, 225, 90], n)); }
  },
  newyear(t) { rect(0, 7, W, 25, [4, 4, 24]); fireworks(t, 6); say(t, 'HAPPY NEW YEAR', [255, 225, 90]); },
  peas(t) { sky([60, 24, 10], [84, 40, 12]); rect(0, 30, W, 2, [150, 95, 50]); rect(19, 22, 22, 8, [70, 76, 92]); rect(19, 22, 22, 1, [170, 178, 195]); rect(16, 24, 3, 1, [170, 178, 195]); rect(41, 24, 3, 1, [170, 178, 195]); rect(20, 29, 20, 1, [40, 44, 56]); for (let i = 0; i < 9; i++) { const y = 21 - (Math.sin(t * 5 + i * 1.7) > .5 ? 1 : 0); px(20 + i * 2 + (i % 2), y, [240, 220, 170]); if (i % 2) px(21 + i * 2, y, [50, 25, 20]); } for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) { const a = mod(j - t * 5, 9) / 9; if (a < .8) px(22 + i * 5 + Math.sin(j * .9 + i + t) * 1.3, 19 - j, [190 - j * 8, 185 - j * 8, 180 - j * 8]); } say(t, 'GOOD LUCK IN THE NEW YEAR', [255, 220, 120]); },
  hearts(t) { sky([54, 0, 30], [96, 10, 48]); const C = [[255, 40, 80], [255, 130, 180], [255, 220, 230]]; for (let i = 0; i < 11; i++) heart(mod(hash(i) * 62 + Math.sin(t * 1.2 + i) * 3, 64), 34 - mod(t * (3 + hash(i + 2) * 4) + hash(i + 6) * 30, 32), C[i % 3]); const b = mod(t, 1.1), big = b < .15 || (b > .28 && b < .42); heart(26, big ? 24 : 25, [255, 30, 70], true); if (big) { heart(25, 24, [255, 60, 95], true); heart(27, 24, [255, 60, 95], true); } },
  lovebirds(t) { sky([40, 6, 60], [104, 34, 62]); rect(0, 30, W, 1, [150, 95, 50]); for (let i = 0; i < 9; i++) px(4 + i * 7, 29 + i % 2 * 2, [50, 160, 60]); const q = mod(t, 11), g = q < 4 ? 20 - q * 4 : 4, B = ['.BB...', 'BBKY..', 'BBBB..', '.BBBB.', '..BBBB', '..O...']; const hop = q < 4 ? Math.floor(t * 4) % 2 : 0; spr(B, 28 - g - 4, 24 - hop, { B: [80, 150, 255], K: [0, 0, 0], Y: [255, 200, 50], O: [255, 150, 60] }, false); spr(B, 28 + g - 1, 24 - hop, { B: [255, 90, 150], K: [0, 0, 0], Y: [255, 200, 50], O: [255, 150, 60] }, true); if (q > 4) for (let i = 0; i < 4; i++) { const a = (q - 4) / 2 - i * .7; if (a > 0 && a < 2.2) heart(27 + Math.sin(a * 3 + i) * 5, 22 - a * 8, [255, 50, 90]); } },
  stpat(t) { sky([10, 40, 70], [10, 60, 44]); const RB = [[255, 50, 50], [255, 150, 40], [255, 235, 60], [60, 220, 90], [70, 130, 255], [170, 90, 240]], g = Math.min(1, mod(t, 14) / 3); for (let i = 0; i < 6; i++) for (let a = 0; a < 3.1416 * g; a += .015) px(30 - Math.cos(a) * (27 - i), 32 - Math.sin(a) * (24 - i), RB[i]); rect(0, 30, W, 2, [16, 110, 40]); for (let i = 0; i < 7; i++) { const x = 3 + i * 7, s = Math.round(Math.sin(t * 1.4 + i)); spr(['G.G', 'GGG', '.G.'], x + s * .5, 28, { G: [50, 210, 80] }); } rect(52, 25, 9, 6, [70, 70, 84]); rect(51, 25, 11, 1, [150, 150, 165]); for (let i = 0; i < 8; i++) px(53 + i, 24 - (i % 3 === 1 ? 1 : 0), Math.sin(t * 6 + i * 2) > .4 ? [255, 255, 210] : [255, 195, 30]); const c = mod(t, 2); if (c < .8) px(56 + c * 3, 23 - Math.sin(c * 4) * 6, [255, 225, 80]); },
});

// ---- Easter to Thanksgiving ------------------------------------------------
const OR = [255, 130, 20], FR = [225, 40, 50], FW = [235, 235, 235], FB = [50, 80, 200];
function flag(x, y, w, h, t) { for (let i = 0; i < w; i++) { const d = Math.round(Math.sin(i * .45 - t * 3) * Math.min(1, i / 6)), sh = .82 + .18 * Math.cos(i * .45 - t * 3); for (let j = 0; j < h; j++) { const canton = i < w * .42 && j < Math.ceil(h * .55), c = canton ? ((i + j * 2) % 4 === 1 ? FW : FB) : j % 2 ? FW : FR; px(x + i, y + j + d, c.map(v => v * sh)); } } }
const BUN = ['.W.W....', '.W.W....', '.WWW....', 'WKWWWW..', 'WWWWWWWW', '.WWWWWWT', '.WW..WW.'], TURK = ['..RORYR....', '.ROYORYR...', 'RYOROYOR.B.', 'OROYROYOBKB', 'RYBBBBBOBBY', '.BBBBBBBBR.', '..BBBBBBB..', '...BBBBB...'];
const TP = { R: [215, 60, 40], O: [245, 140, 40], Y: [255, 205, 80], B: [165, 95, 50], K: [0, 0, 0] };
Object.assign(S, {
  egghunt(t) { meadow(t); const E = [[255, 120, 180], [120, 200, 255], [255, 225, 80], [180, 130, 255], [120, 235, 140]]; for (let i = 0; i < 8; i++) { const x = 3 + i * 8, c = E[i % 5]; rect(x, 28, 2, 1, c); rect(x - 1, 29, 4, 2, c); rect(x - 1, 29 + i % 2, 4, 1, [255, 255, 255]); } const hop = .8, n = Math.floor(t / hop), a = mod(t, hop) / hop, stop = n % 6 > 3, k = Math.floor(n / 6) * 4 + Math.min(4, n % 6) + (stop ? 0 : a), x = 68 - mod(k * 5, 84); spr(BUN, x, 24 - (stop ? 0 : Math.sin(a * 3.14) * 5), { W: [240, 235, 235], K: [40, 20, 20], T: [255, 255, 255] }); if (stop) px(x - 1, 28, Math.floor(t * 8) % 2 ? [255, 150, 170] : [240, 235, 235]); },
  smallflags(t) { sky([14, 20, 70], [104, 60, 50]); rect(0, 31, W, 1, [24, 116, 44]); for (let i = 0; i < 6; i++) { const x = 1 + i * 11; rect(x, 27, 4, 4, [205, 205, 210]); rect(x + 1, 26, 2, 1, [205, 205, 210]); rect(x + 6, 25, 1, 6, [160, 140, 110]); const d = Math.sin(t * 2 + i * .7) > .3 ? 1 : 0; for (let k = 0; k < 4; k++) for (let j = 0; j < 3; j++) px(x + 7 + k, 25 + j + (k > 1 ? d : 0), k < 2 && j < 2 ? FB : j % 2 ? FW : FR); } },
  juneteenth(t) { for (let x = 0; x < W; x++) { const e = 21 - Math.round(Math.sin((x + 4) / 72 * 3.1416) * 4); for (let y = 7; y < 32; y++) px(x, y, y < e ? [8, 24, 108] : [110, 8, 20]); px(x, e, [150, 60, 130]); } fireworks(t, 3); const p = 1 + .08 * Math.sin(t * 2), R = 9 * p; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; for (let r = R - 1; r < R + 1.5; r += .5) px(31 + Math.cos(a) * r, 20 + Math.sin(a) * r, [170, 178, 215]); } for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) { const a = Math.atan2(x, -y), r = Math.hypot(x, y), m = mod(a + .628, 1.2566) - .628; if (r < 6.2 * .42 / (.42 * Math.cos(m) + .62 * Math.abs(Math.sin(m)) + .001)) px(31 + x, 20 + y, [170, 178, 215]); } say(t, 'JUNETEENTH', [255, 235, 150]); },
  july4(t) { sky([4, 4, 26], [4, 4, 26]); fireworks(t, 5); rect(24, 7, 1, 25, [170, 170, 175]); flag(25, 8, 20, 9, t); rect(0, 31, W, 1, [20, 110, 40]); },
  grill(t) { meadow(t); disc(30, 24, 5, (x, y) => y >= 0 ? [215, 45, 40] : null); rect(24, 23, 13, 1, [200, 200, 205]); rect(26, 29, 1, 3, [170, 170, 175]); rect(34, 29, 1, 3, [170, 170, 175]); for (let i = 0; i < 3; i++) { const x = 25 + i * 4, up = Math.floor(t / 1.6) % 3 === i ? Math.sin(mod(t, 1.6) / 1.6 * 3.14) * 7 : 0; rect(x, 21 - up, 3, 2, i === 1 ? [240, 110, 70] : [160, 90, 50]); } for (let i = 0; i < 7; i++) { const a = mod(t * .5 + i / 7, 1); px(28 + (i % 3) * 3 + Math.sin(a * 8 + i) * 2, 20 - a * 13, [185, 185, 185]); } for (let i = 0; i < 6; i++) if (Math.sin(t * 9 + i * 2) > .1) px(26 + i * 2, 24, [255, 170, 40]); [[6, 24], [54, 24]].forEach(([x, y]) => { rect(x, y, 1, 7, [160, 140, 110]); flag(x + 1, y, 6, 4, t); }); },
  lawnchair(t) { meadow(t); const s = Math.sin(t * .9) * .5; spr(['S........', '.S.......', '.WS......', '..S.HH...', '..WSHG...', '...SCCC..', '...WCCCLL', '....SWSWL', '...S...S.'], 24, 22, { S: [225, 225, 230], W: [60, 190, 240], H: [245, 190, 150], G: [70, 70, 90], C: [255, 120, 60], L: [245, 190, 150] }); rect(39, 26, 6, 5, [230, 50, 50]); rect(39, 26, 6, 1, [245, 245, 245]); rect(35, 26 + Math.round(s), 1, 2, [255, 225, 90]); const z = mod(t * .6, 1); for (let i = 0; i < 2; i++) { const a = mod(z + i * .5, 1); text('s', Math.round(30 + a * 9), Math.round(23 - a * 11), [225, 225, 245], 'Z'); } spr(FLY[Math.floor(t * 6) % 2], 8 + Math.sin(t * .5) * 7, 16 + Math.sin(t * 1.3) * 5, { A: [255, 210, 60], B: [255, 140, 30], K: [80, 50, 20] }); },
  pumpkin(t) { sky([22, 6, 34], [22, 6, 34]); const f = .72 + .16 * Math.sin(t * 9) + .12 * Math.sin(t * 23), G = [255 * f, 220 * f, 60 * f]; [[8, 27, 4], [31, 23, 8], [56, 27, 4]].forEach(([x, y, r], n) => { for (let j = -r; j <= r; j++) for (let i = -r - 2; i <= r + 2; i++) if ((i / (r + 2)) ** 2 + (j / r) ** 2 <= 1.05) px(x + i, y + j, mod(i, 4) === 0 ? [205, 90, 10] : OR); rect(x, y - r - 2, 2, 2, [70, 170, 60]); if (n === 1) { for (let k = 0; k < 3; k++) { rect(x - 5 - k * .5 + 1, y - 3 + k, 1 + k, 1, G); rect(x + 4 - k * .5, y - 3 + k, 1 + k, 1, G); } for (let i = -6; i <= 6; i++) { const yy = y + 6 - Math.round(i * i / 14); if (mod(i, 4) !== 2) px(x + i, yy, G); px(x + i, yy - 1, G); } } else { px(x - 2, y - 1, G); px(x + 2, y - 1, G); rect(x - 1, y + 1, 3, 1, G); } }); for (let i = 0; i < 3; i++) spr(Math.floor(t * 9 + i) % 2 ? ['B...B', '.BBB.'] : ['.BBB.', 'B...B'], mod(t * (7 + i) + i * 27, 84) - 8, 8 + i % 2 * 2 + Math.sin(t * 2 + i), { B: [170, 125, 215] }); },
  witch(t) { nightsky(t, 151); disc(30, 14, 8, (x, y) => hash(x * 3 + y * 7) > .86 ? [200, 170, 90] : [245, 215, 120]); const x = 72 - mod(t * 9, 106); spr(['....H.....', '...HHH....', '..HHHHH...', '...SS.....', '..CCCCC..Y', 'BBCCBBBBYY', '..CCC....Y'], x, 9 + Math.sin(t * 1.6) * 2, { H: [150, 70, 215], S: [110, 220, 90], C: [150, 70, 215], B: [190, 125, 60], Y: [235, 195, 80] }); grass(t, [0, 36, 14], [10, 120, 50], 31); [[7, 0], [51, 2]].forEach(([g, p]) => { const y = 21 + Math.sin(t * 1.4 + p) * 2, X = g + Math.sin(t * .6 + p) * 3; spr(['.WWW.', 'WWWWW', 'WKWKW', 'WWWWW', 'WWWWW', Math.floor(t * 4) % 2 ? 'W.W.W' : '.W.W.'], X, y, { W: [225, 225, 240], K: [0, 0, 0] }); }); },
  oldglory(t) { sky([6, 18, 84], [70, 60, 96]); const q = mod(t, 22), k = q < 7 ? 0 : q < 8.5 ? (q - 7) / 1.5 : q < 20.5 ? 1 : 1 - (q - 20.5) / 1.5; rect(17, 7, 1, 25, [190, 190, 195]); flag(18, 8 + Math.round(k * 8), 28, 13, t * .8); rect(0, 31, W, 1, [24, 116, 44]); if (q > 8.5 && q < 20.5) text('s', Math.round(64 - (q - 8.5) * 11.7), 12, [255, 235, 180], 'THANK YOU VETERANS'); },
  turkeyrun(t) { sky([52, 22, 6], [88, 44, 10]); rect(0, 31, W, 1, [170, 110, 50]); const x = mod(t * 9, 112) - 16, h = Math.abs(Math.sin(t * 5)) * 2, f = Math.floor(t * 9) % 2, o = x - 26 + Math.sin(t * 1.4) * 4, oh = Math.abs(Math.sin(t * 4)) * 2, bite = Math.floor(t * 3) % 2; spr(TURK, x, 21 - h, TP); (f ? [3, 7] : [4, 6]).forEach(i => rect(x + i, 29 - h, 1, 2, [255, 180, 60])); px(x + 12, 20 - h, [150, 210, 255]); rect(o, 20 - oh, 13, 11, [190, 195, 205]); rect(o + 1, 21 - oh, 11, 1, [90, 95, 110]); [2, 5, 8].forEach(i => px(o + i, 21 - oh, [255, 60, 40])); rect(o + 2, 23 - oh, 9, 6, [255, bite ? 130 : 90, 20]); rect(o + 3, 24 - oh, 7, 4, [255, 200, 60]); if (bite) rect(o + 13, 28 - oh, 5, 1, [190, 195, 205]); for (let i = 0; i < 6; i++) { const y = 7 + mod(hash(i) * 25 + t * 4, 24); px(mod(hash(i + 3) * 64 + Math.sin(t + i) * 4, 64), y, [TP.R, TP.O, TP.Y][i % 3]); } },
  pie(t) { sky([44, 18, 6], [80, 38, 10]); rect(0, 30, W, 2, [150, 95, 50]); for (let i = 0; i < 10; i++) { const y = 7 + mod(hash(i + 5) * 24 + t * (3 + hash(i) * 2), 23), x = mod(hash(i + 9) * 64 + Math.sin(t * 1.3 + i) * 4, 64), c = [TP.R, TP.O, TP.Y][i % 3], f = Math.floor(t * 3 + i) % 2; px(x, y, c); px(x + 1, y, c); px(x + f, y + 1, c); px(x + f, y - 1, c); } rect(17, 29, 28, 1, [200, 205, 215]); rect(18, 27, 26, 2, [235, 170, 80]); rect(20, 26, 22, 1, [215, 105, 25]); for (let i = 0; i < 9; i++) px(18 + i * 3, 26, [255, 205, 120]); disc(31, 24, 2, [250, 250, 245]); rect(29, 25, 5, 1, [250, 250, 245]); px(31, 21, [250, 250, 245]); for (let i = 0; i < 3; i++) for (let j = 0; j < 8; j++) { const a = mod(j - t * 4, 8) / 8; if (a < .75) px(24 + i * 7 + Math.sin(j * .9 + i * 2) * 1.2, 21 - j, [185 - j * 8, 180 - j * 8, 170 - j * 8]); } },
});

// ---- Lunar New Year ---------------------------------------------------------
const RED = [225, 25, 20], GOLD = [255, 200, 40], REDSKY = [[64, 0, 10], [108, 14, 4]], INK = [[6, 4, 40], [40, 8, 60]];
function lantern(x, y, t) {
  const g = .75 + .25 * Math.sin(t * 3 + x), s = Math.round(Math.sin(t * 1.3 + x) * .6);
  px(x + 2, y - 1, GOLD); rect(x + 1 + s, y, 3, 1, GOLD); rect(x + s, y + 1, 5, 3, [255 * g, 40 * g, 20]); px(x + 2 + s, y + 2, [255, 190, 70]); px(x + 1 + s, y + 2, [255, 110, 40]); px(x + 3 + s, y + 2, [255, 110, 40]); rect(x + 1 + s, y + 4, 3, 1, GOLD); px(x + 2 + s, y + 5, RED); px(x + 2 + s, y + 6, RED);
}
const lanterns = t => { [1, 58].forEach(x => lantern(x, 8, t)); };
const floor = (c, hi) => { rect(0, 30, W, 2, c); for (let i = 0; i < 16; i++) px(hash(i + 60) * 64, 30, hi); };
const hop = (t, sp, h) => Math.abs(Math.sin(t * sp)) * h;
const cross = (t, sp, w, gap = 12) => mod(t * sp, W + w + gap) - w;
const ZP = {
  rat: { G: [150, 150, 170], L: [205, 205, 220], P: [255, 140, 160], K: [0, 0, 0], E: [190, 190, 205] },
  ox: { B: [190, 95, 40], L: [225, 140, 80], H: [250, 240, 205], N: [255, 185, 160], K: [20, 5, 0], G: GOLD },
  tiger: { O: [255, 140, 20], K: [15, 5, 0], W: [255, 245, 225], N: [255, 110, 120] },
  rabbit: { W: [245, 245, 250], P: [255, 150, 175], K: [200, 0, 40], S: [190, 195, 215] },
  horse: { B: [245, 125, 50], M: [255, 190, 60], K: [10, 0, 0], N: [235, 130, 80] },
  goat: { W: [250, 245, 230], H: [230, 170, 70], K: [0, 0, 0], S: [205, 195, 175], B: [255, 255, 255], P: [255, 150, 150] },
  monkey: { B: [215, 125, 45], F: [255, 220, 170], K: [0, 0, 0] },
  rooster: { R: [255, 40, 30], Y: [255, 185, 40], K: [0, 0, 0], G: [20, 190, 120], T: [60, 120, 255], O: [255, 130, 20], W: [255, 235, 180] },
  dog: { D: [235, 150, 60], W: [255, 240, 215], K: [0, 0, 0], R: RED },
  pig: { P: [255, 150, 170], D: [235, 95, 125], K: [0, 0, 0], N: [255, 195, 205] },
};
const ZA = {
  rat: ['..........EE.EE...', '..........EPEPE...', '....GGGGG.GGGGGG..', '..GGGGGGGGGGGKGGG.', '.GGGGGGGGGGGGGGGGP', '.GGGGGGGGGGGGGGG..', '.GGLLLLLLLGGLL....'],
  ox: ['..............H.....H', '..............HH...HH', '...............HBBBH.', '..BBBBB..BBBBBBBBBBB.', '.BBBBBBBBBBBBBBKBBBKB', 'B.BBBBBBBBBBBBBBBBBB.', 'B.BBBBBBBBBBBBB.NNNN.', 'B.BBBBBBBBBBBGG.NKKN.', 'B.LBBBBBBBBBBG...NN..', '..LLLLBBBBBLL........'],
  tiger: ['...............O....O', '...............OOOOOO', 'OK.............OKOOKO', '.O...KOOKOOKOOOOOKKOO', '.K..OKOOKOOKOOKWOOOOW', '.O.OOKOOKOOKOOKWWNNWW', '.KOOOKOOKOOKOOOOWKKW.', '...OOOOOOOOOOOOO.WW..', '...OOWWWWWWWWOOO.....'],
  rabbit: ['.........WW..WW', '.........WP..WP', '.........WP.WP.', '.........WP.WP.', '.........WWWWW.', '...WWWWW.WWWKWW', '..WWWWWWWWWWWWP', '.WWWWWWWWWWPWW.', 'WWWWWWWWWWWWW..', 'WWWWWWWWWWW....', '.SWWWWSSWW.....'],
  horse: ['................BB...', '..............MMBBB..', '.............MMBBKBB.', '............MMBBBBBBB', '...........MMBBBB.BNN', 'MM.BBBBBBBBMBBBB.....', 'MMMBBBBBBBBBBBBB.....', 'MM.BBBBBBBBBBBBB.....', 'M..BBBBBBBBBBBB......', '...BBBB...BBBB.......'],
  goat: ['...........HHH....', '..........H.HHWW..', '..........H.HWWWW.', '............WWKWWP', '.WWWWWWWWWWWWWWWWW', 'WWWWWWWWWWWWWW.B..', '.WWWWWWWWWWWW..B..', '.WWWWWWWWWWWS.....', '.SWWWSSSWWWS......'],
  monkey: ['...BBBB...', '..BBBBBB..', '.FBFFFFBF.', '.FBFKFKFF.', '..BFFFFF..', '...FKKF...', '..BBBBBB..', '.BBBFFBBB.', '.BBBFFBBB.', '..BBBBBB..'],
  rooster: ['............RRR..', '...........RRRR..', 'TT.........YYYKY.', 'GTT........YYYYOO', 'GGTT......YYYRR..', 'GGTT.....YYYYRR..', '.GGTYYYYYYYYY....', '.GGYYWWWYYYYY....', '..GYYYWWWYYYY....', '....YYYYYYYY.....', '.....YYYYYY......'],
  dog: ['..DD.........D...D.', '.D..D........DD.DD.', '.D...........DDDDD.', '..D.........DDKDKD.', '..DDDDDDDDDDDWWWWW.', '..DDDDDDDDDDDWWKWW.', '..DDDDDDDDDDRRWWW..', '..DDDWWWWDDWWR.....', '..DDWWWWWWWWW......'],
  pig: ['..............D..D..', '....PPPPPPP..PPDPPD.', '..PPPPPPPPPPPPPPPPP.', 'D.PPPPPPPPPPPPKPPPNN', '.DPPPPPPPPPPPPPPPNDD', '..PPPPPPPPPPPPPPPNNN', '..PPPPPPPPPPPPPPPP..', '...PPPPPPPPPPPPPD...', '...PPPPPPPPPPPPP....'],
};
function legs(x, y, at, f, c, len = 2) { at.forEach((a, i) => { const s = (i + f) % 2 ? 1 : 0; rect(x + a + s, y, 2, len - (s && f ? 1 : 0), c); }); }
function walk(id, x, y, t, at, c, len = 2, rate = 6) { spr(ZA[id], x, y, ZP[id]); legs(Math.round(x), Math.round(y) + ZA[id].length, at, Math.floor(t * rate) % 2, c, len); }
const coin = (x, y, t) => { const w = Math.abs(Math.sin(t * 5)); if (w > .5) { disc(x, y, 1, GOLD); px(x, y, [150, 80, 0]); } else rect(x, y - 1, 1, 3, [255, 235, 140]); };
function cracker(x, y0, y1, t, k = 0) {
  px(x, y0 - 1, GOLD); const burn = mod(t * 2.2 + k * 5, 17), end = Math.min(y1, y1 - Math.max(0, burn - 3) * 1.6);
  for (let y = y0; y < end; y++) { px(x - (y % 2), y, y % 4 < 2 ? RED : [255, 90, 40]); px(x + 1 - (y % 2), y, RED); }
  if (burn > 3 && end > y0) { for (let i = 0; i < 9; i++) { const a = hash(i + Math.floor(t * 12)) * 6.28, r = hash(i * 3 + Math.floor(t * 12)) * 4; px(x + Math.cos(a) * r, end + Math.sin(a) * r, [GOLD, [255, 255, 220], [255, 120, 30]][i % 3]); } }
}
const BAMBOO = [1, 6, 14, 24, 37, 48, 56, 61];
function bamboo(t, front) { BAMBOO.forEach((x, i) => { if ((i % 3 === 0) !== front) return; const c = front ? [50, 190, 70] : [10, 100, 45]; for (let y = 7; y < 31; y++) px(x, y, (y + i * 2) % 6 ? c : [190, 235, 110]); for (let k = 0; k < 3; k++) { const s = Math.sin(t + i) > 0 ? 1 : 0; px(x + 1, 9 + k * 7 + i % 3, c); px(x + 2, 9 + k * 7 + i % 3 + s, c); } }); }
const BOUNCE = ['.OO.....OO..', '.OKO...OKO..', '..OOKOKOOO..', '.OOOOKOOOOO.', '.OOKOOOKOOO.', '.OWWWNWWWOO.', '..WKWWWKWO..', '..OWKKKWOO..', '.KOWWWWOOK..', '.OOWWWWOOO..', '.KOWWWWOOK..', '..OOWWOOO...', '..OO..OOO...'];
// Two of them. Facing right; flap lifts the wing.
const BIRD = ['TT.......RRR...', 'GTT......RRRR..', 'GGTT.....BBKB..', '.GGT.....BBBBOO', '.GGBBB..BBBRR..', '..BBBBBBBBBR...', '..BBBBBBBBB....', '...BBBBBBBB....', '....BBBBBB.....'];
const HE = { T: [40, 200, 255], G: [20, 200, 110], R: [255, 40, 40], B: [255, 160, 40], K: [0, 0, 0], O: [255, 230, 80], W: [255, 110, 30] };
const SHE = { T: [255, 190, 210], G: [255, 235, 225], R: [255, 50, 90], B: [255, 245, 230], K: [0, 0, 0], O: [255, 170, 40], W: [255, 180, 205] };
function bird(x, y, p, flip, flap, step) {
  spr(BIRD, x, y, p, flip); const wx = Math.round(x) + (flip ? 7 : 3); y = Math.round(y); if (flap) { rect(wx, y + 2, 4, 2, p.W); rect(wx + 1, y + 4, 3, 1, p.W); } else { rect(wx, y + 5, 5, 2, p.W); }
  const l = Math.round(x) + (flip ? 6 : 5); rect(l + (step ? 1 : 0), y + 9, 1, 30 - y - 9, p.O); rect(l + 3 - (step ? 1 : 0), y + 9, 1, 30 - y - 9, p.O);
}
Object.assign(S, {
  zrat(t) { sky(...INK); lanterns(t); floor([90, 45, 15], [150, 90, 40]); const x = cross(t, 9, 26), y = 22; for (let i = 0; i < 9; i++) px(x - i, y + 5 - Math.round(Math.sin(i * .6 + t * 5) + i * .25), [255, 140, 160]); walk('rat', x, y, t, [3, 6, 12, 15], [255, 140, 160], 2, 10); disc(x + 20, y + 2, 2, [255, 140, 10]); px(x + 20, y - 1, [40, 200, 60]); px(x + 19, y + 1, [255, 200, 90]); },
  zox(t) { sky([20, 60, 90], [120, 90, 30]); for (let i = 0; i < 9; i++) disc(i * 8, 20 + Math.round(2 * Math.sin(i * 1.7)), 3, [16, 80, 40]); rect(0, 24, W, 8, [20, 70, 90]); for (let r = 0; r < 3; r++) for (let i = 0; i < 16; i++) { const x = i * 4 + r * 2, y = 25 + r * 3; if (Math.sin(t * 2 + i + r) > .5) px(x + 2, y, [120, 200, 230]); px(x, y, [90, 230, 70]); px(x, y - 1, [60, 190, 60]); } const x = cross(t, 5, 21); walk('ox', x, 18, t, [2, 5, 10, 13], [130, 60, 25], 3, 3); },
  ztiger(t) {
    sky([0, 26, 20], [6, 60, 30]); bamboo(t, false); rect(0, 30, W, 2, [20, 110, 40]);
    const q = mod(t, 22);
    if (q < 7) walk('tiger', -22 + q * 13, 19, t, [3, 6, 11, 14], [255, 140, 20], 2, 7);   // strolls through like a proper tiger
    else { // then comes back bouncing on its tail
      const k = (q - 7) * 1.25, b = k - Math.floor(k), h = Math.sin(b * 3.14) * 8, squash = b < .12 || b > .88 ? 1 : 0, x = Math.round(66 - (q - 7) * 5.6), y = Math.round(14 - h + squash * 2), base = y + 13, len = Math.min(30, base + 5 - squash * 2) - base;
      for (let i = 0; i <= len; i++) { const w = i % 2 ? 1 : -1; rect(x + 5 + w, base + i, 2, 1, i % 4 < 2 ? [255, 140, 20] : [90, 40, 0]); }
      spr(BOUNCE, x, y, ZP.tiger, true); const arm = Math.sin(b * 3.14) > .5 ? -2 : 0; rect(x - 2, y + 7 + arm, 3, 2, [255, 140, 20]); rect(x + 11, y + 7 + arm, 3, 2, [255, 140, 20]);
      if (h < 1.5) [-3, 13].forEach((i, j) => px(x + i + (j ? 1 : -1), 29, [190, 235, 110]));
    }
    bamboo(t, true);
  },
  zrabbit(t) { sky(...INK); stars(t, 14, 3); disc(32, 20, 12, (x, y) => mix([255, 240, 190], [225, 190, 110], Math.hypot(x, y) / 13)); floor([20, 70, 60], [60, 170, 120]); const x = cross(t, 10, 15), h = hop(t, 3.2, 7); spr(ZA.rabbit, x, 20 - h, ZP.rabbit); rect(x + 1, 30 - h + (h < 1 ? 0 : 1), 4, 1, [245, 245, 250]); for (let i = 0; i < 5; i++) { const fx = 5 + i * 13; px(fx, 29, [255, 130, 170]); px(fx - 1, 28, [255, 130, 170]); px(fx + 1, 28, [255, 130, 170]); px(fx, 28, GOLD); } },
  zdragon(t) {
    sky([50, 0, 20], [120, 20, 10]); for (let i = 0; i < 5; i++) { const cx = mod(i * 17 - t * 4, 76) - 6, cy = 11 + (i % 3) * 8; rect(cx, cy, 7, 1, [190, 80, 50]); rect(cx + 2, cy - 1, 4, 1, [190, 80, 50]); }
    const at = s => { const u = s * .11; return [mod(s, 124) - 24, 19 + Math.sin(u) * 6.5 + Math.sin(u * .43) * 2]; }, s0 = t * 14;
    for (let i = 46; i > 0; i--) { const [x, y] = at(s0 - i), r = i > 38 ? 1 : 2; if (x > at(s0)[0] + 2) continue; for (let d = -r; d <= r; d++) px(x, y + d, d === r ? [255, 210, 70] : i % 4 < 2 ? [20, 190, 80] : [50, 235, 110]); if (i % 4 === 0) px(x, y - r - 1, [255, 60, 30]); if (i === 14 || i === 32) { px(x, y + r + 1, GOLD); px(x + 1, y + r + 2, GOLD); px(x - 1, y + r + 2, GOLD); } }
    const [x, y] = at(s0), bite = Math.sin(t * 5) > 0 ? 1 : 0;
    spr(['..HH..HH.....', '...HH..HH....', 'R..RGGGGG....', 'RRRGGGWWKGG..', '.RGGGGWWGGGGG', 'RRGGGGGGGGGNG', '.RGGGGGGGGGGG', 'RRGGWEWEWEW..'], x - 4, y - 6, { H: GOLD, G: [40, 220, 100], R: [255, 80, 30], W: [255, 255, 255], K: [0, 0, 0], N: [10, 90, 40], E: [200, 20, 20] }); rect(x - 2, y + 2 + bite, 9, 1, [40, 220, 100]); rect(x - 2, y + 3 + bite, 7, 1, GOLD);
    for (let i = 0; i < 5; i++) px(x + 9 + i * .6, y - 1 - i * .5 + Math.sin(t * 6 + i), [255, 210, 70]);
    const px0 = x + 17, py = 18 + Math.sin(t * 2.4) * 5; disc(px0, py, 2, [255, 245, 200]); px(px0 - 1, py - 1, [255, 255, 255]); for (let i = 0; i < 4; i++) px(px0 + Math.cos(t * 6 + i * 1.57) * 4, py + Math.sin(t * 6 + i * 1.57) * 4, [255, 120, 40]);
  },
  zsnake(t) {
    sky([30, 8, 60], [90, 20, 50]); for (let i = 0; i < 7; i++) { const bx = i * 10 + 1, by = 9 + (i * 5) % 4; px(bx, by, [255, 120, 160]); px(bx + 1, by + 1, [255, 170, 195]); px(bx - 1, by + 1, [255, 120, 160]); rect(bx - 2, by + 2, 9, 1, [110, 60, 40]); } floor([70, 40, 20], [150, 100, 50]);
    const s0 = mod(t * 9, 108) - 4; for (let i = 38; i >= 0; i--) { const x = s0 - i, y = 26 + Math.sin((x) * .36) * 2.6, r = i > 32 ? 0 : 1; for (let d = -r; d <= r + (i < 30 ? 1 : 0); d++) px(x, y + d, i % 6 < 2 ? GOLD : i % 6 < 3 ? [180, 60, 20] : [50, 220, 90]); }
    const y = Math.round(25 + Math.sin(s0 * .36) * 2.6 - 2); rect(s0, y, 6, 4, [50, 220, 90]); rect(s0 + 6, y + 1, 1, 2, [50, 220, 90]); px(s0 + 4, y + 1, [0, 0, 0]); px(s0 + 4, y, [255, 240, 90]); if (mod(t, 1.6) < .8) { rect(s0 + 7, y + 2, 2, 1, [255, 50, 50]); px(s0 + 9, y + 1, [255, 50, 50]); px(s0 + 9, y + 3, [255, 50, 50]); }
  },
  zhorse(t) { sky([78, 6, 24], [110, 52, 4]); disc(48, 21, 6, [255, 210, 70]); for (let i = 0; i < W; i++) { const h = 25 - Math.round(3 * Math.abs(Math.sin(i * .11 + 1))); rect(i, h, 1, 31 - h, [70, 14, 20]); } rect(0, 30, W, 2, [150, 80, 20]); const x = cross(t, 24, 21, 30), f = mod(Math.floor(t * 9), 4), y = 17 - [0, 1, 2, 1][f]; spr(ZA.horse, x, y, ZP.horse); const c = [245, 125, 50], b = y + 10; if (f < 2) { rect(x + 1, b, 3, 1, c); px(x, b + 1, c); px(x - 1, b + 2, c); rect(x + 13, b, 3, 1, c); px(x + 16, b + 1, c); px(x + 17, b + 2, c); } else { rect(x + 5, b, 1, 2, c); px(x + 6, b + 2, c); rect(x + 10, b, 1, 2, c); px(x + 9, b + 2, c); } for (let i = 0; i < 10; i++) { const a = mod(t * 2 + i * .1, 1); px(x - 2 - a * 14 - i % 3, 30 - a * 5 * hash(i), [230, 170, 90]); } },
  zgoat(t) { sky([4, 34, 104], [40, 84, 108]); const R = [[2, 27], [17, 24], [34, 27], [50, 23]]; for (let i = 0; i < W; i++) { const y = 30 - 3 * Math.abs(Math.sin(i * .3)); rect(i, y, 1, 32 - y, [40, 130, 60]); } R.forEach(([x, y]) => { rect(x, y, 11, 32 - y, [84, 76, 92]); rect(x, y, 11, 1, [190, 185, 200]); }); const q = mod(t * .7, 6), k = Math.floor(q), a = Math.min(1, (q - k) * 2.2), P = [[-20, 27], ...R, [70, 24], [-20, 27]], A = P[k], B = P[k + 1] || A, x = A[0] + (B[0] - A[0]) * a - 3, y = A[1] + (B[1] - A[1]) * a - 11 - Math.sin(a * 3.14) * 6; if (k < 5) { spr(ZA.goat, x, y, ZP.goat); [2, 4, 9, 11].forEach(i => rect(x + i, y + 9, 1, 2, [205, 195, 175])); } },
  zmonkey(t) { sky(...INK); for (let i = 0; i < W; i++) px(i, 8 + Math.round(1.5 * Math.sin((i % 16) / 16 * 3.14)), [170, 100, 30]); [6, 22, 38, 54].forEach(x => lantern(x, 10, t)); floor([80, 30, 10], [170, 90, 30]); const q = t * 1.1, k = Math.floor(q), a = q - k, n = mod(k, 7), x0 = -10 + n * 12, s = Math.sin((a - .5) * 3.14), hx = x0 + a * 12, x = hx - 5 + s * 4, y = 18 - Math.abs(s) * 2; for (let i = 0; i < 9; i++) px(hx + (x + 5 - hx) * i / 8, 9 + (y - 9) * i / 8, [215, 125, 45]); spr(ZA.monkey, x, y, ZP.monkey); for (let i = 0; i < 6; i++) px(x - i * .8 + 1, y + 9 + Math.sin(i * .8) * 2, [215, 125, 45]); rect(x + 9, y + 5, 1, 3, [215, 125, 45]); disc(x + 11, y + 4, 1, [255, 120, 140]); px(x + 11, y + 2, [60, 200, 80]); },
  zrooster(t) {
    sky(...REDSKY); lanterns(t); floor([90, 40, 10], [200, 120, 40]);
    const q = mod(t, 20), beat = Math.floor(t * 4) % 2, meet = Math.min(1, q / 4), dance = q > 4 && q < 9 || q > 14.5, kiss = q >= 9 && q < 11, gone = q > 18.4 ? (q - 18.4) * 24 : 0;
    const d = (dance ? beat : 0), step = q < 4 || gone ? Math.floor(t * 8) % 2 : 0, ax = -16 + 24 * meet - gone + (kiss ? 1 : 0), bx = 64 - 25 * meet + gone - (kiss ? 1 : 0);
    bird(ax, 18 - d, HE, false, dance && beat, step); bird(bx, 18 - (dance ? 1 - beat : 0), SHE, true, dance && !beat, step);
    if (kiss || q > 11 && q < 12) { const a = q - 9, hy = 17 - a * 2.6; spr(['X.X', 'XXX', '.X.'], 31, hy, { X: [255, 60, 110] }); spr(['X.X', 'XXX', '.X.'], 26 - a, hy + 4, { X: [255, 130, 170] }); spr(['X.X', 'XXX', '.X.'], 36 + a, hy + 3, { X: [255, 130, 170] }); }
    if (q > 11 && q < 14) { const w = q > 12.2 ? Math.round(Math.sin(t * 22) * .8) : 0; rect(30 + w, 25, 5, 5, [255, 250, 230]); rect(31 + w, 24, 3, 1, [255, 250, 230]); if (q > 12.8) { px(30 + w, 26, [90, 50, 20]); px(31 + w, 27, [90, 50, 20]); px(32 + w, 26, [90, 50, 20]); px(33 + w, 27, [90, 50, 20]); px(34 + w, 26, [90, 50, 20]); } }
    if (q >= 14) { const h = gone ? hop(t, 9, 2) : beat * 2; spr(['.RR..', '.YYY.', '.KYKO', 'YYYYY', '.YYY.', '.O.O.'], 30 - gone * .8, 24 - h, { Y: [255, 230, 60], K: [0, 0, 0], O: [255, 140, 30], R: RED }); if (q < 16.5) { burst(20, 13, (q - 14) / 1.6, GOLD, 10); burst(46, 13, (q - 14.5) / 1.6, [255, 70, 90], 10); } confetti(t, 12, 5); }
  },
  zdog(t) { sky(...REDSKY); lanterns(t); floor([90, 40, 10], [200, 120, 40]); const x = cross(t, 13, 19, 16), h = hop(t, 6, 2); spr(ZA.dog, x, 20 - h, ZP.dog); legs(Math.round(x), 29 - Math.round(h), [3, 6, 10, 13], Math.floor(t * 10) % 2, [255, 240, 215], 2); const bx = x + 25, by = 27 - hop(t, 4, 9); rect(bx, by, 2, 4, RED); px(bx, by - 1, GOLD); for (let i = 0; i < 6; i++) { const a = hash(i + Math.floor(t * 14)) * 6.28; px(bx + Math.cos(a) * 3, by - 2 + Math.sin(a) * 3, i % 2 ? GOLD : [255, 255, 220]); } },
  zpig(t) { sky(...REDSKY); for (let i = 0; i < 9; i++) coin(4 + mod(i * 23, 58), 7 + mod(hash(i) * 26 + t * (6 + i % 3), 26), t + i); floor([120, 60, 10], GOLD); for (let i = 0; i < 9; i++) { rect(i * 8 - 1, 30, 5, 2, GOLD); rect(i * 8, 29, 3, 1, [255, 235, 140]); } const x = cross(t, 7, 20), y = 19 - hop(t, 5, 1); walk('pig', x, y, t, [4, 7, 12, 15], [235, 95, 125], 2, 6); },
  zeve(t) { sky([4, 2, 34], [46, 6, 44]); stars(t, 10, 9); for (let i = 0; i < 9; i++) { const y = 34 - mod(t * (2.2 + hash(i) * 1.6) + hash(i + 4) * 34, 34), x = 3 + i * 7 + Math.sin(t * .7 + i) * 2; rect(x, y, 4, 3, [255, 120, 20]); rect(x + 1, y + 1, 2, 2, [255, 220, 90]); rect(x + 1, y + 3, 2, 1, [255, 60, 20]); } for (let i = 0; i < W; i++) { const h = 28 + (i % 13 < 2 || i % 13 > 10 ? 0 : 1); rect(i, h, 1, 32 - h, [70, 10, 14]); } for (let i = 0; i < 6; i++) rect(4 + i * 11, 30, 2, 1, Math.sin(t + i * 3) > -.8 ? [255, 200, 80] : [120, 60, 20]); },
});
// New Year's Day: the year's animal dances between two strings of firecrackers.
const FEET = { rat: [3, 12, 'P', 2], ox: [2, 11, 'B', 3], tiger: [3, 12, 'O', 2], rabbit: [2, 8, 'W', 1], horse: [4, 11, 'B', 3], goat: [2, 10, 'S', 2], monkey: [2, 6, 'B', 2], dog: [3, 11, 'W', 2], pig: [4, 12, 'D', 2] };
function festive(t) {
  for (let i = 0; i < 12; i++) { const y = 7 + mod(hash(i) * 25 + t * 5, 24); px(mod(hash(i + 9) * 64 + Math.sin(t * 2 + i) * 2, 64), y, i % 2 ? GOLD : [255, 60, 40]); }
  cracker(3, 9, 27, t); cracker(60, 9, 27, t, 1.7);
}
function dancer(id, t) {
  const art = ZA[id], w = art[0].length, [a, b, c, len] = FEET[id], left = Math.cos(t * .5) < 0, h = Math.round(hop(t, 5, 3)), step = Math.floor(t * 8) % 2;
  const x = Math.round(32 + Math.sin(t * .5) * 20 - w / 2), foot = 30 - len - h;
  spr(art, x, foot - art.length, ZP[id], left);
  [a, b].forEach((f, i) => { const at = left ? w - f - 2 : f; rect(x + at, foot, 2, len - (i === step ? 1 : 0) || 1, ZP[id][c]); });
}
for (const id of Object.keys(FEET)) S['day' + id] = t => { sky(...REDSKY); fireworks(t, 2); floor([120, 20, 10], GOLD); festive(t); dancer(id, t); };
S.dayrooster = t => {
  sky(...REDSKY); fireworks(t, 2); floor([120, 20, 10], GOLD); festive(t);
  const beat = Math.floor(t * 4) % 2, s = Math.round(Math.sin(t * .8) * 5);
  bird(12 + s, 18 - beat, HE, false, beat, 0); bird(37 + s, 17 + beat, SHE, true, !beat, 0);
};
for (const id of ['dragon', 'snake']) S['day' + id] = t => { S['z' + id](t); fireworks(t, 1); festive(t); };

// ---- entry point -----------------------------------------------------------
const NOON = DAY.map(c => [...c]), DUSK = [[40, 16, 84], [112, 52, 24]];
// ---- more nights and winds ----------------------------------------------------
const lamp = t => { if (nite) { stars(t, 16, 61); moon(54, 12, 4); } else sun(63, 7, 9, t); };
const SHEEP = [['..WWWW....', '.WWWWWWFF.', 'WWWWWWWFKF', '.WWWWWWFF.', '..B...B...'], ['..WWWW....', '.WWWWWWFF.', 'WWWWWWWFKF', '.WWWWWWFF.', '.B.....B..']], SHEEPP = { W: [240, 240, 240], F: [180, 130, 120], K: [0, 0, 0], B: [180, 130, 120] };
const zzz = (t, x, y) => { for (let i = 0; i < 3; i++) { const a = mod(t * .22 + i / 3, 1); if (a < .92) text('s', Math.round(x + a * 9 + Math.sin(a * 7 + i)), Math.round(y - a * 11), [150, 200, 255], 'Z'); } };
const WASH = [[['TT.TT', 'TTTTT', '.TTT.', '.TTT.', '.TTT.'], [255, 90, 90]], [['PPPP', 'PPPP', 'P..P', 'P..P', 'P..P'], [90, 150, 255]], [['WWWWW', 'WWWWW', '.W.W.'], [240, 240, 240]], [['SS.', 'SS.', 'SSS'], [120, 230, 120]]];
const wash = (i, x, y, flip) => spr(WASH[i][0].map(r => r.replace(/[A-Z]/g, 'X')), x, y, { X: WASH[i][1] }, flip);
const CATS = { sit: ['O..O..', 'OOOO..', 'GOGO..', 'OOOO.O', '.OOO.O', '.OOOOO'] };
Object.assign(S, {
  sheep(t) {
    sky(...NIGHT); stars(t, 18, 77); moon(56, 11, 3); zzz(t, 3, 17);
    deck2(t); rect(29, 23, 1, 6, [180, 120, 50]); rect(35, 23, 1, 6, [180, 120, 50]); rect(28, 24, 9, 1, [180, 120, 50]); rect(28, 26, 9, 1, [180, 120, 50]);
    for (let k = -1; k < 2; k++) { const x = mod(t * 14, 56) + k * 56 - 14, a = (x - 14) / 22, y = 23 - (a > 0 && a < 1 ? Math.sin(a * Math.PI) * 11 : 0); spr(SHEEP[Math.floor(t * 5) % 2], x, y, SHEEPP); }
  },
  sleepymoon(t) {
    sky(...NIGHT); stars(t, 20, 88); const y = 17 + Math.round(Math.sin(t * .8) * 1.2), x = 47;
    for (let j = -8; j <= 8; j++) for (let i = -8; i <= 8; i++) if (i * i + j * j <= 68 && (i - 5) ** 2 + (j + 1) ** 2 > 42) px(x + i, y + j, [245, 235, 170]);
    rect(x - 6, y - 1, 3, 1, [170, 90, 40]); px(x - 5, y + 3, [170, 90, 40]); px(x - 4, y + 4, [170, 90, 40]); px(x - 6, y + 1, [255, 140, 130]);
    for (let i = 0; i < 5; i++) rect(x - 5 + i, y - 8 - (i > 1 ? 1 : 0) + Math.floor(i / 2), 4, 2, [230, 50, 60]); rect(x - 7, y - 6, 6, 1, [245, 245, 245]); px(x + 4, y - 5, [245, 245, 245]); px(x + 4, y - 4, [245, 245, 245]);
    zzz(t, x - 18, 19); drift(PUFF.huge, 25, .8, 66, 92, t, NP); drift(PUFF.big, 26, .8, 26, 92, t, NP); drift(PUFF.sml, 9, 1.6, 20, 80, t, NP);
  },
  lighthouse(t) {
    sky(...NIGHT); deck(t, 12, 5, 9, 1.6, 5, NFILL, NEDGE);
    const a = t * .8, c = Math.cos(a), s = Math.sin(a) * .28, L = Math.abs(c) * 60;
    for (let q = 4; q < L; q++) { const w = 1 + q * .09; for (let j = -w; j <= w; j++) { const X = Math.round(8 + Math.sign(c) * q), Y = Math.round(15 + s * q + j); if ((X + Y) % 2 === 0 || q < 14) px(X, Y, q < 30 ? [255, 240, 140] : [200, 180, 80]); } }
    for (let x = 0; x < W; x++) { const y = 29 + Math.round(Math.sin(x * .5 + t * 1.6) * .6); rect(x, y, 1, H - y, [0, 50, 135]); if (Math.sin(x * .5 + t * 1.6) < -.6) px(x, y, [140, 200, 255]); }
    for (let j = 0; j < 13; j++) rect(j < 6 ? 6 : 5, 18 + j, j < 6 ? 5 : 7, 1, Math.floor(j / 3) % 2 ? [235, 50, 45] : [240, 240, 240]);
    rect(5, 17, 7, 1, [150, 150, 150]); rect(7, 13, 3, 4, [255, 240, 140]); rect(6, 12, 5, 1, [235, 50, 45]); rect(7, 11, 3, 1, [235, 50, 45]); rect(3, 30, 11, 2, [130, 90, 60]);
    const b = 74 - mod(t * 2.4, 90); rect(b, 28, 7, 1, [180, 100, 50]); rect(b + 1, 29, 5, 1, [180, 100, 50]); rect(b + 3, 24, 1, 4, [180, 180, 180]); if (mod(t, 1.6) < .8) px(b + 3, 23, [255, 70, 50]);
  },
  dogsignal(t) { // somebody in town needs a dog
    sky(...NIGHT); deck(t, 19, 7, 11, 1.2, 5, NFILL, NEDGE); deck(t, 11, 5, 8, 2, 23, NFILL, NEDGE);
    const cx = 41 + Math.sin(t * .4) * 5, on = mod(t, 23) > 1.2 || Math.floor(t * 9) % 2;
    if (on) {
      for (let y = 20; y < 27; y++) { const k = (27 - y) / 8, X = 20 + (cx - 20) * k * .72, w = .6 + k * 5; for (let i = -w; i <= w; i++) if ((Math.round(X + i) + y) % 2) px(X + i, y, [190, 175, 70]); }
      for (let j = -6; j <= 6; j++) for (let i = -10; i <= 10; i++) if (i * i / 100 + j * j / 37 <= 1) px(cx + i, 14 + j, [255, 235, 110]);
      spr(['K.......KK..', 'K......KKKK.', 'K......KKKKK', 'KKKKKKKKK...', '.KKKKKKKK...', '.KKKKKKKK...', '.K.K..K.K...'], cx - 5, 11, { K: [0, 0, 0] });
    }
    [[0, 7], [7, 4], [13, 5], [26, 3], [34, 6], [42, 4], [50, 8], [58, 5]].forEach(([x, h], i) => { rect(x, 32 - h, 8, h, [54, 50, 128]); for (let j = 1; j < h; j += 2) for (let k = 1; k < 7; k += 2) if (hash(i * 9 + j * 5 + k) > .5) px(x + k, 32 - h + j, [255, 200, 80]); });
    const wag = Math.floor(t * 5) % 2;
    spr(['..OOO...', '.BOOKO..', '.BOOOOOK', '.B.OOO..', '..OWWO..', '.OOWWO..', '.OOOOO..'], 1, 18, { O: [230, 150, 60], B: [170, 90, 30], K: mod(t, 4) < .2 ? [230, 150, 60] : [40, 20, 60], W: [245, 240, 225] });
    px(1, wag ? 22 : 23, [230, 150, 60]); px(wag ? 0 : 1, wag ? 21 : 22, [230, 150, 60]);
  },
  laundry(t) {
    sky(...NIGHT); stars(t, 14, 99); moon(50, 13, 5); grass(t * 2.5, [0, 36, 14], [10, 120, 50], 31);
    rect(2, 17, 1, 14, [170, 110, 60]); rect(27, 17, 1, 14, [170, 110, 60]); for (let x = 2; x < 28; x++) px(x, 18 + Math.round(Math.sin((x - 2) / 25 * Math.PI) * 1.5), [160, 160, 160]);
    const n = Math.floor(t / 5), a = t - n * 5, gone = n % 4;
    for (let i = 0; i < 4; i++) if (i !== gone || a < 1) wash(i, 4 + i * 6 + (Math.sin(t * 7 + i) > 0 ? 1 : 0), 20, false);
    if (a >= 1) { const q = a - 1; wash(gone, 4 + gone * 6 + q * 16 + q * q * 2, 19 - Math.sin(q * 1.1) * 9 + Math.sin(t * 6), Math.floor(t * 4) % 2 === 1); }
    for (let i = 0; i < 4; i++) { const x = mod(t * (26 + i * 5) + hash(i) * 110, 110) - 20; rect(x, 10 + i * 5, 7, 1, [70, 80, 140]); }
  },
  trampoline(t) { // every windy day in Texas
    sky(...DAY); lamp(t); drift(PUFF.big, 8, 11, 20, 100, t, N(DP, NP)); drift(PUFF.sml, 15, 8, 70, 92, t, N(DP, NP)); grass(t * 2.5, N([10, 80, 20], [0, 36, 14]), N([30, 150, 40], [10, 130, 50]), 30);
    const x = mod(t * 15, 118) - 16, b = Math.abs(Math.sin(t * 2.1)), y = 24 - b * 9, a = t * 2.6, C = Math.cos(a), Q = Math.sin(a);
    for (const f of [-6, 0, 6]) for (let j = 1; j < 5; j++) px(x + f * C - j * Q, y + f * Q + j * C, N([225, 225, 235], [170, 170, 190]));
    for (let i = -8; i <= 8; i += .5) { px(x + i * C, y + i * Q, Math.abs(i) > 6 ? [255, 210, 40] : N([30, 60, 200], [60, 110, 255])); }
    guy(x - 26, 25, [240, 60, 60], Math.floor(t * 8) % 2, true);
    for (let i = 0; i < 4; i++) { const X = mod(t * (30 + i * 5) + hash(i) * 110, 110) - 20; rect(X, 11 + i * 5, 7, 1, N([130, 150, 185], [70, 80, 140])); }
  },
  powerout(t) { // a candle, a cat and the storm outside
    rect(0, 7, W, 25, [0, 0, 0]); const s = strike(t, 7), k = s.k > .4;
    rect(19, 8, 27, 20, k ? [40, 44, 170] : [4, 4, 30]); for (let i = 0; i < 16; i++) { const y = 8 + mod(hash(i) * 20 + t * (24 + hash(i + 3) * 8), 20); px(20 + mod(hash(i + 7) * 25 - y * .2, 25), y, RAINC); }
    for (const x of [18, 32, 46]) rect(x, 7, 1, 22, [185, 120, 60]); for (const y of [7, 18, 28]) rect(18, y, 29, 1, [185, 120, 60]); rect(15, 29, 35, 1, [220, 150, 80]);
    const f = Math.sin(t * 9) + Math.sin(t * 5.3 + 1); for (let y = 12; y < 32; y++) for (let x = 46; x < 64; x++) { const d = Math.hypot(x - 55, (y - 19) * 1.1); if (d < 8 + f * .5 && d > 3 && (x + y) % 2) px(x, y, d < 5.5 ? [215, 130, 40] : [135, 50, 10]); }
    rect(54, 22, 3, 7, [245, 235, 210]); rect(52, 29, 7, 1, [190, 190, 190]); px(55, 21, [130, 90, 60]); px(55 + (f > 1 ? 1 : 0), 18, [255, 170, 40]); rect(54, 19, 3, 1, [255, 200, 60]); rect(54, 20, 3, 1, [255, 235, 140]);
    const jump = s.a < .5 && s.bolt; spr(CATS.sit, 6, jump ? 21 : 23, { O: [255, 150, 50], G: mod(t, 5) < .2 ? [255, 150, 50] : [140, 255, 120] }); if (mod(t, 2) < 1) px(12, jump ? 23 : 25, [255, 150, 50]);
  },
  cloudshapes(t) { // what does that one look like?
    sky(...DAY); sun(63, 7, 7, t); const A = [
      ['..............W...W', '...............WWW.', '....WWWWWWW.....W..', '..WWWWWWWWWWW..WW..', '.WWWWWWWWWWWWWWWW..', 'WWKWWWWWWWWWWWWW...', 'WWWWWWWWWWWWWWW....', 'GGGGWWWWWWWWGG.....', '..GGGGGGGGGG.......'],
      ['.WW..WW........', '.WW..WW........', '.WW..WW........', '..WWWWW........', '.WKWWKWW.......', '.WWWWWWWWWWW...', '..WWWWWWWWWWWW.', '...WWWWWWWWWWWW', '...GGGGGGGGGGG.'],
      ['.WWWW..............', 'WWKWWW.............', 'WWWWWW.............', '..WWWW....WW.......', '...WWWWWWWWWWW.....', '...WWWWWWWWWWWWW...', '....WWWWWWWWWWGWWW.', '....GG..GGGG.GG..WW', '....GG....GG.......']];
    A.forEach((a, i) => drift(a, [10, 16, 9][i], 3.4, i * 42, 126, t, { ...DP, K: [60, 90, 160] })); treeline(PINE, PINE_HI, .7);
  },
  kite(t) {
    sky(...DAY); lamp(t); drift(PUFF.mid, 9, 3, 30, 92, t, DP); drift(PUFF.sml, 17, 2, 70, 80, t, DP); grass(t * 2, [10, 80, 20], [30, 150, 40]);
    const x = 42 + Math.sin(t * .7) * 9, y = 14 + Math.sin(t * 1.3) * 3, gx = 12 + Math.sin(t * .35) * 3; for (let i = 0; i < 30; i++) { const a = i / 30; px(gx + 3 + (x - gx - 3) * a, 25 + (y + 4 - 25) * a + Math.sin(a * 3.1) * 3, [200, 200, 210]); }
    for (let j = -4; j <= 4; j++) { const w = 3 - Math.floor(Math.abs(j) * .8); for (let i = -w; i <= w; i++) px(x + i, y + j, (i < 0) === (j < 0) ? [240, 50, 60] : [255, 215, 50]); }
    for (let i = 1; i < 5; i++) px(x + 2 + i * 1.6, y + 4 + i * 1.4 + Math.sin(t * 6 + i), i % 2 ? [255, 215, 50] : [240, 50, 60]); guy(gx, 25, [70, 150, 255], 1, true);
  },
});
function deck2(t) { // a floor of cloud
  for (let x = 0; x < W; x++) { const y = 28 + Math.round(1.2 * Math.sin(x * .55) + .6 * Math.sin(x * .23 + 2)); rect(x, y, 1, H - y, NFILL); px(x, y, NEDGE); }
}

// ---- visitors: short see-through clips that cross a scene now and then ----------
// Each is [seconds, draw(t)]. They come from the side, so the clock may also show them mirrored.
const COW = [['.......H.H', 'WWBBWWWWW.', 'WWBBWWWKWP', 'BWWWWBWWWP', '.WWWWWWW..', '.W.W..W.W.'], ['.......H.H', 'WWBBWWWWW.', 'WWBBWWWKWP', 'BWWWWBWWWP', '.WWWWWWW..', '..W.W.W.W.']], COWP = { W: [240, 240, 240], B: [185, 95, 45], K: [60, 30, 120], P: [255, 140, 150], H: [230, 200, 120] };
function saucer(x, y, t) {
  spr(['.....GGG.....', '....GGWGG....', '..SSSSSSSSS..', 'SSSSSSSSSSSSS', '...DDDDDDD...'], x - 6, y, { G: [70, 235, 255], W: [255, 255, 255], S: [185, 185, 200], D: [130, 60, 210] });
  for (let i = 0; i < 4; i++) px(x - 5 + i * 3 + (i > 1 ? 1 : 0), y + 3, (i + Math.floor(t * 6)) % 2 ? [255, 60, 60] : [255, 230, 60]);
}
function beam(x, y, t, to = 31) { for (let j = y; j <= to; j++) { const w = 1.5 + (j - y) * .3; for (let i = -Math.round(w); i <= w; i++) if ((i + j + Math.floor(t * 8)) % 2) px(x + i, j, [90, 230, 120]); } }
const glide = (a, b, k) => a + (b - a) * (1 - (1 - Math.min(1, Math.max(0, k))) ** 2);
function abduct(t, who) {
  const x = t < 5 ? glide(84, 32, (t - 3) / 1.8) : t < 9.8 ? 32 : 32 - (t - 9.8) ** 2 * 60, y = 8 + Math.round(Math.sin(t * 2.4) * .6) - (t > 9.8 ? Math.round((t - 9.8) * 4) : 0), up = Math.min(1, Math.max(0, (t - 5.8) / 3));
  if (t > 5.1 && t < 9.3) beam(32, y + 5, t); if (up < 1) who(t, up); if (t > 3) saucer(x, y, t);
}
const JET = ['R..........', 'RR...WWWW..', 'RWWWWWWWBBW', '.WWWWWWWWWW', '....GGG....'], HELI = ['.....B....', '...BBBBB..', 'T.BBBBGGB.', 'TBBBBBGGGB', 'T..BBBBBB.', '....G..G..', '...GGGGGG.'];
const heli = (x, y, t, P) => { spr(HELI, x, y, P); const w = Math.floor(t * 14) % 2 ? 5 : 2; rect(x + 5 - w, y - 1, w * 2 + 1, 1, [225, 225, 225]); px(x, y + 2 + Math.floor(t * 14) % 3, [225, 225, 225]); };
const ROCK = ['..R..', '.WWW.', '.WBW.', '.WWW.', 'RWWWR', 'R.W.R'], ROCKP = { R: [240, 50, 50], W: [240, 240, 245], B: [70, 170, 255] };
const flutter = (x, y, t, A, B) => spr(FLY[Math.floor(t * 7) % 2], x, y, { A, B, K: [150, 110, 60] });
export const VISITS = {
  butterflies: [9, t => { [[0, 0, [255, 150, 40], [255, 220, 90]], [-9, 5, [90, 170, 255], [200, 230, 255]], [-17, -1, [240, 90, 200], [255, 190, 240]]].forEach(([a, b, c, d], i) => flutter(-6 + t * 10 + a, 14 + b + Math.sin(t * 3 + i * 2) * 4, t + i * .2, c, d)); }],
  jet: [7, t => { const x = -14 + t * 17; for (let i = 0; i < 34; i++) { const X = x - 2 - i; if (i < 26 || i % 2) rect(X, 10 + (i > 14 ? 0 : 0), 1, i > 18 ? 1 : 2, i > 18 ? [170, 185, 215] : [225, 230, 240]); } spr(JET, x, 8, { R: [235, 50, 60], W: [240, 240, 245], B: [60, 150, 255], G: [150, 160, 180] }); }],
  helicopter: [9, t => heli(-12 + t * 9.2, 9 + Math.sin(t * 1.7) * 1.5, t, { B: [240, 60, 50], G: [150, 215, 255], T: [240, 200, 60] })],
  rocket: [6, t => { const y = 30 - t * t * 1.9, n = Math.min(26, 31 - y - 6); for (let i = 0; i < n; i++) { const w = .6 + i * .09; for (let j = -w; j <= w; j++) if (hash(i * 3 + Math.round(j) * 9 + Math.floor(t * 9)) > .25) px(32 + j, y + 7 + i, i < 3 ? [255, 200, 60] : [205, 205, 215]); } if (t < 1.6) for (let i = -7; i <= 7; i++) if (hash(i + Math.floor(t * 9) * 5) > .3) px(32 + i * (1 + t * .4), 31, [225, 215, 205]); spr(ROCK, 30, y, ROCKP); px(32, y + 6, [255, 235, 120]); px(32, y + 7 + Math.floor(t * 12) % 2, [255, 130, 30]); }],
  stuntplane: [9, t => { const at = q => { const a = Math.min(1, Math.max(0, (q - 2.8) / 3)) * 2 * Math.PI, x = q < 2.8 ? -8 + q * 14 : q < 5.8 ? 31 : 31 + (q - 5.8) * 14; return [x + Math.sin(a) * 9, 22 - 7 + Math.cos(a) * 7, Math.cos(a) < 0]; }; for (let i = 1; i < 34; i++) { const q = t - i * .055; if (q > 0) { const [x, y] = at(q); px(x, y, i > 22 ? [170, 185, 215] : [235, 235, 245]); } } const [x, y, back] = at(t); spr(['..YYY.', 'Y..B..', 'YYYYYR', '..YYY.'], x - 3, y - 2, { Y: [255, 205, 40], B: [150, 110, 60], R: [230, 60, 50] }, back); }],
  paperplane: [8, t => spr(['WW......', '.WWWW...', '..WWWWWW', '.WWGG...', '.W......'], -9 + t * 10, 12 + Math.sin(t * 1.4) * 4 + t * .6, { W: [245, 245, 245], G: [150, 165, 200] })],
  bee: [9, t => { const at = q => [-6 + q * 8.6 + Math.sin(q * 3) * 3, 15 + Math.sin(q * 4.2) * 5]; for (let i = 2; i < 12; i += 2) { const [x, y] = at(t - i * .13); px(x, y + 2, [240, 230, 150]); } const [x, y] = at(t); spr(Math.floor(t * 14) % 2 ? ['.WW..', 'YKYK.', 'YKYKY', '.....'] : ['.....', 'YKYK.', 'YKYKY', '.WW..'], x, y, { W: [215, 235, 255], Y: [255, 205, 30], K: [110, 60, 20] }); }],
  skydiver: [11, t => { const x = 20 + t * 2 + Math.sin(t * 1.4) * 2, y = -2 + t * 3.1, C = [[240, 50, 60], [245, 245, 245], [60, 130, 255]]; for (let j = 0; j < 4; j++) { const w = [2, 4, 5, 5][j]; for (let i = -w; i <= w; i++) px(x + i, y + j, C[Math.floor((i + 6) / 2) % 3]); } for (let j = 0; j < 4; j++) { px(x - 4 + j, y + 4 + j, [190, 190, 200]); px(x + 4 - j, y + 4 + j, [190, 190, 200]); } guy(x, y + 8, [255, 180, 40], Math.floor(t * 2) % 2, false); }],
  redballoon: [10, t => { const x = 40 + Math.sin(t * 1.1) * 3, y = 30 - t * 3.6; disc(x, y, 3, [235, 40, 50]); px(x - 1, y - 2, [255, 170, 170]); px(x, y + 4, [235, 40, 50]); for (let j = 0; j < 7; j++) px(x + Math.sin(t * 2 + j * .8), y + 5 + j, [205, 205, 215]); }],
  dragonfly: [8, t => { const n = Math.floor(t / 1.3), a = Math.min(1, (t - n * 1.3) * 3), P = k => k > 5 ? [76, 10] : k < 1 ? [-9, 14] : [6 + k * 9 + hash(k) * 5, 10 + hash(k + 4) * 9], [ax, ay] = P(n), [bx, by] = P(n + 1), x = ax + (bx - ax) * a, y = ay + (by - ay) * a; spr(Math.floor(t * 15) % 2 ? ['..W.W...', 'TTTTTTBK', '..W.W...'] : ['...WW...', 'TTTTTTBK', '........'], x, y, { W: [200, 235, 255], T: [40, 210, 190], B: [30, 150, 230], K: [240, 90, 60] }); }],
  blimp: [15, t => { const x = -32 + t * 6.6, y = 8 + Math.round(Math.sin(t * .8)); for (let j = 0; j < 9; j++) { const w = [8, 12, 14, 15, 15, 15, 14, 12, 8][j]; rect(x + 15 - w, y + j, w * 2, 1, j < 1 || j > 7 ? [205, 60, 50] : [235, 235, 240]); } rect(x - 2, y + 1, 4, 2, [205, 60, 50]); rect(x - 2, y + 6, 4, 2, [205, 60, 50]); rect(x + 11, y + 9, 8, 2, [150, 160, 180]); text('s', x + 7, y + 7, [30, 70, 200], "Y'ALL"); }],
  drone: [9, t => { const x = -12 + t * 9, y = 9 + Math.sin(t * 2.2) * 1.5, f = Math.floor(t * 16) % 2; rect(x, y + 1, 9, 1, [190, 195, 205]); rect(x + 3, y + 2, 3, 1, [190, 195, 205]); rect(x + (f ? 0 : 1), y, f ? 3 : 1, 1, [235, 235, 240]); rect(x + (f ? 6 : 7), y, f ? 3 : 1, 1, [235, 235, 240]); px(x + 4, y + 3, [190, 195, 205]); rect(x + 2, y + 4, 5, 4, [190, 125, 60]); rect(x + 4, y + 4, 1, 4, [255, 215, 120]); px(x + 4, y + 1, Math.floor(t * 3) % 2 ? [255, 60, 60] : [60, 255, 90]); }],
  flyingpig: [10, t => { const f = Math.floor(t * 5) % 2, x = -12 + t * 8, y = 11 + Math.sin(t * 2.5) * 2; spr(['.........E.', '.PPPPPPPPP.', 'CPPPPPPPKPN', '.PPPPPPPPPN', '..P.P.P.P..'], x, y, { P: [255, 145, 165], E: [235, 90, 120], K: [60, 30, 60], N: [235, 90, 120], C: [235, 90, 120] }); spr(f ? ['WW..', '.WWW', '..WW'] : ['....', '..WW', '.WWW', 'WW..'], x + 2, f ? y - 2 : y, { W: [245, 245, 255] }); }],

  ufocow: [12, t => abduct(t, (q, up) => { const x = q < 3.4 ? -12 + q * 11.5 : 27; spr(COW[q < 3.4 ? Math.floor(q * 6) % 2 : up ? Math.floor(q * 9) % 2 : 0], x, 26 - up * 14, COWP); if (q > 4 && q < 5.4) { rect(33, 20, 1, 3, [255, 230, 60]); px(33, 24, [255, 230, 60]); } })],
  ufoman: [12, t => abduct(t, (q, up) => { const x = q < 3 ? -6 + q * 12.4 : 31; guy(x, 26 - up * 15, [240, 70, 60], Math.floor(q * (up ? 12 : 8)) % 2 && (q < 3 || up > 0) ? 1 : 0, up > 0 || q > 4); if (q > 3.8 && q < 5.4) { rect(36, 21, 1, 3, [255, 230, 60]); px(36, 25, [255, 230, 60]); } })],
  ufoback: [14, t => { const x = t < 9 ? glide(84, 32, t / 2) : 32 + (t - 9) ** 2 * 50, y = 8 + Math.round(Math.sin(t * 2.4) * .6), dn = Math.min(1, Math.max(0, (t - 3) / 3.5)); if (t > 2.6 && t < 7.4) beam(32, y + 5, t); if (t > 3) { const X = t > 8.5 ? 27 - (t - 8.5) * 8 : 27, Y = 12 + dn * 14; spr(COW[t > 8.5 ? Math.floor(t * 6) % 2 : 0], X, Y, COWP, t > 8.5); const h = t > 8.5 ? X + 1 : X + 8; px(h, Y - 3, [255, 255, 255]); rect(h - 1, Y - 2, 3, 1, [255, 60, 200]); rect(h - 1, Y - 1, 3, 1, [255, 220, 60]); } saucer(x, y, t); }],
  nightjet: [9, t => { const x = -13 + t * 9.5; spr(['D..........', 'DD.........', 'DDDDDDDDDDD', '.DYDYDYDYDD', '....DDD....'], x, 9, { D: [130, 135, 190], Y: [255, 215, 110] }); if (mod(t, 1) < .2) { px(x, 8, [255, 40, 40]); px(x + 5, 14, [255, 40, 40]); } if (mod(t + .5, 1) < .15) px(x + 11, 11, [255, 255, 255]); }],
  searchlight: [11, t => { const x = -14 + t * 8, y = 9 + Math.sin(t * 1.5), a = Math.sin(t * 1.4) * .7; for (let j = y + 7; j < 32; j++) { const q = j - y - 6, w = 1 + q * .22; for (let i = -w; i <= w; i++) if ((Math.round(x + 5 + a * q + i) + Math.round(j)) % 2) px(x + 5 + a * q + i, j, [230, 220, 120]); } heli(x, y, t, { B: [60, 110, 240], G: [150, 215, 255], T: [240, 200, 60] }); if (mod(t, .8) < .2) px(x + 5, y - 2, [255, 40, 40]); }],
  satellite: [10, t => { const x = -10 + t * 8.4, y = 9 + t * .7; spr(['BB...BB', 'BB.S.BB', 'BBSSSBB', 'BB.S.BB', 'BB...BB'], x, y, { B: [60, 130, 255], S: [215, 215, 225] }); if (mod(t, 1.4) < .3) px(x + 3, y + 2, [255, 60, 60]); }],
  comet: [4, t => { const x = 78 - t * 30, y = 7 + t * 4.2; for (let i = 26; i > 0; i--) for (let j = -1; j <= 1; j++) if (!j || i < 14) if (hash(i * 5 + j + Math.floor(t * 12)) > i / 34) px(x + i, y - i * .14 + j * i * .1, i < 9 ? [190, 240, 255] : [90, 150, 255]); disc(x, y, 1, [255, 255, 255]); }],
  astronaut: [14, t => { const x = -10 + t * 6, y = 14 + Math.sin(t * .7) * 4, f = Math.floor(t * 1.2) % 2; for (let i = 0; i < 16; i++) px(x - 2 - i, y + 4 + Math.sin(i * .5 + t * 2) * 1.6, [255, 170, 60]); spr(f ? ['..WWWW..', '..WVVV..', '..WVVVW.', 'GWWWWW.W', 'GWRWBW..', 'GWWWWW..', '.WW.WW..', '.W...WW.'] : ['..WWWW.W', '..WVVV.W', '..WVVVW.', 'GWWWWW..', 'GWRWBW..', 'GWWWWW..', '..WWWW..', '.WW..W..'], x, y, { W: [240, 240, 245], V: [255, 190, 50], G: [160, 165, 180], R: [255, 60, 60], B: [60, 140, 255] }); }],
  batswarm: [7, t => { for (let i = 0; i < 7; i++) { const x = -8 + t * 14 - hash(i) * 26, y = 9 + hash(i + 3) * 13 + Math.sin(t * 4 + i * 2) * 2; spr((Math.floor(t * 8 + i) % 2) ? ['P...P', 'PP.PP', '.PPP.'] : ['.....', '.PPP.', 'PP.PP', 'P...P'], x, y, { P: [190, 120, 230] }); } }],
};
for (const id in VISITS) S['visit_' + id] = VISITS[id][1];

// ---- casts: characters only, for the layers animation -----------------------
// The clock draws the sky and the weather itself, so these leave the background see-through.
let mood = '', dark = false; // mood is '', 'rough' (sleet, storm, wind) or 'snow'
const XTREE = ['....S....', '...SSS...', '....G....', '...GoG...', '...GGg...', '..GGGGg..', '..oGGog..', '...GGg...', '..GGoGg..', '.GGGGGGg.', '.oGGGGog.', '..GGoGg..', '.GGGGGGg.', 'GGoGGGoGg', 'GGGGoGGGg', '....T....', '....T....'];
const XROOFS = ['.......................................................', '......WW....................WW.........................', '......KK..W...........W.....KK................WW..W....', '...W..KK.WWW.........WWW....KKW...............KK.WWW...', '..WWW.KKWWWWW.......WWwWW..WKWWW......W.......KKWWwWW..', '.WWwWWWWWwbwWW.....WWwbwWWWWWWwWWW...WWW.....WWWwbwWWW.', 'WWwbwWWwbYYbwWW...WWwbYYbwWWwbYbwWW.WWwWW...WWwbYYbwWWW', 'wbYYbwwbbYYbbwwWWWwwbbYYbbwwbbYbbwwWwbYbwWWWwwbbYYbbwww'];
const XSLEIGH = [['.d.....d.....d........R....', 'dD....dD....dD.......FMR...', 'NDDD..DDDD..DDDD..L..RRMRLL', '..DDDHHDDDHHHDDDHHLRRRRRRRL', '.d..d.d..d..d..d...LLLLLLL.'], ['.d.....d.....d........R....', 'dD....dD....dD.......FMR...', 'NDDD..DDDD..DDDD..L..RRMRLL', '..DDDHHDDDHHHDDDHHLRRRRRRRL', '..dd...dd....dd....LLLLLLL.']];
const XPAL = { day: { G: [0, 120, 30], g: [0, 80, 15], T: [90, 45, 0], S: [255, 210, 0], W: [200, 210, 230], w: [130, 145, 170], b: [50, 20, 20], Y: [255, 180, 40], K: [90, 35, 30], R: [220, 20, 20], D: [160, 100, 50], d: [110, 65, 30], N: [255, 0, 0], F: [255, 190, 140], M: [240, 240, 240], H: [120, 75, 20], L: [210, 150, 40], 1: [255, 32, 32], 2: [255, 200, 0], 3: [40, 140, 255], 4: [255, 60, 200] }, night: { G: [0, 240, 0], g: [0, 150, 0], T: [150, 0, 0], S: [255, 255, 0], W: [240, 240, 240], w: [150, 150, 150], b: [0, 0, 0], Y: [255, 240, 0], K: [150, 0, 0], R: [255, 0, 0], D: [240, 150, 0], d: [150, 150, 0], N: [255, 0, 0], F: [255, 150, 150], M: [240, 240, 240], H: [150, 150, 0], L: [240, 150, 0], 1: [255, 0, 0], 2: [255, 255, 0], 3: [0, 150, 255], 4: [255, 0, 255] } };
S.xmas = t => { // repeats every 30 seconds; the geese on a clear day fly between Santa's two passes
  const P = XPAL[dark ? 'night' : 'day'], k = Math.floor(t * 10) % 300, rough = mood === 'rough', pass = k >= 10 && k < 110 ? 0 : k >= 170 && k < 270 ? 1 : -1;
  if (pass >= 0) {
    const a = pass ? k - 170 : k - 10, y = (pass ? 9 - a * .16 : .6) + .8 * Math.sin(a / 7);
    const shake = rough ? .5 + 1.5 * Math.sin(t * 9) + hash(Math.floor(t * 6)) : 0;
    spr(XSLEIGH[Math.floor(t * (rough ? 6 : 3.3)) % 2], pass ? -28 + a : 66 - a, 7 + Math.round(Math.max(0, y + shake)), P, pass === 1);
  }
  const bare = dark ? { W: [230, 40, 20], w: [150, 0, 0] } : { W: [150, 52, 40], w: [96, 34, 30] };
  spr(XROOFS, 9, 24, mood === 'snow' ? P : { ...P, ...bare });
  let n = 0;
  XTREE.forEach((row, j) => [...row].forEach((c, i) => px(i, 15 + j, c === 'o' ? P[1 + (n++ + Math.floor(t * 5 / 3)) % 4] : P[c])));
};

// Draws over black and over grey: a pixel that changes with the background is not solid.
// A glow counts as solid only where it is bright. Returns RGB and which pixels are solid.
export function drawCast(id, t, m = '', night = false) {
  const keep = [sky, sun, moon, stars], none = () => {};
  mood = m; dark = night; CLIP = TOP;
  const over = v => { F.fill(v); S[id](t); return F.slice(TOP * W * 3); };
  sky = none; sun = none; moon = none; stars = none;
  const a = over(0), b = over(60);
  [sky, sun, moon, stars] = keep;
  const solid = new Uint8Array(a.length / 3);
  for (let i = 0; i < solid.length; i++) {
    const j = i * 3, same = a[j] === b[j] && a[j + 1] === b[j + 1] && a[j + 2] === b[j + 2];
    solid[i] = same || Math.max(a[j], a[j + 1], a[j + 2]) > 90 ? 1 : 0;
  }
  return { rgb: a, solid };
}

export function draw(id, t, when = '') {
  nite = when === 'night';
  (when === 'dusk' ? DUSK : NOON).forEach((c, i) => { DAY[i] = c; });
  F.fill(0); CLIP = TOP; S[id](t); nite = false;
  return F.slice(TOP * W * 3);
}
