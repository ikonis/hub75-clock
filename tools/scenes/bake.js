// Turns scenes.js into the files the clock plays: scenes/*.scene and themes/Scene - *.json.
//
//   node tools/scenes/bake.js                     everything, into the repo
//   node tools/scenes/bake.js --only owl,ufo      just these
//   node tools/scenes/bake.js --private DIR       the birthdays in DIR/names.json, into DIR
//
// The file layout is described in clock-cpp/include/ScenePlayer.h.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { S, VISITS, draw, drawCast, names } from './scenes.js';

const W = 64, H = 25, FPS = 15, FADE = 8;
const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const arg = name => { const i = process.argv.indexOf(name); return i < 0 ? null : process.argv[i + 1]; };

const TITLES = {
  balloon: 'Balloon', wildflowers: 'Wildflowers', hawk: 'Hawk', lake: 'Lake Day', fireflies: 'Fireflies',
  armadillo: 'Armadillo', owl: 'Pine Owl', meteor: 'Shooting Star', puffs: 'Puffs', flock: 'Flock',
  moonpeek: 'Moon Peek', greylid: 'Grey Lid', dimglow: 'Sun Glow', nightlid: 'Night Lid', puddles: 'Puddles',
  frog: 'Frog Hop', umbrella: 'Umbrella Dash', treeflash: 'Treeline Flash', scaredog: 'Scared Dog',
  rumble: 'Rolling Thunder', egg: 'Egg', meltsun: 'Melting Sun', shadedog: 'Shade Dog', mirage: 'Mirage',
  fogpines: 'Foggy Pines', foglights: 'Headlights', leaves: 'Blown Leaves', hat: 'Runaway Hat',
  frost: 'Frost Creep', chimney: 'Chimney', icicles: 'Icicles', slider: 'Slider', snowman: 'Tiny Snowman',
  snowpanic: 'Snow Panic', tornado: 'Tornado', sunrise: 'Sunrise', sunset: 'Sunset', possum: 'Possum', ufo: 'UFO',
  pollen: 'Pine Pollen', bluebonnets: 'Bluebonnets', roses: 'Tyler Roses', banner: 'Banner Plane',
  cardinal: 'Cardinal', longhorn: 'Longhorn', ducks: 'Duck Parade', mow: 'Mow Day', train: 'Freight Train',
  rex: 'T-Rex', bigfoot: 'Bigfoot', coyote: 'Coyote', raccoon: 'Trash Panda', bats: 'Bats',
  sheep: 'Counting Sheep', sleepymoon: 'Sleepy Moon', lighthouse: 'Lighthouse', catsignal: 'Cat Signal', laundry: 'Runaway Laundry',
  trampoline: 'Flying Trampoline', powerout: 'Power Out', cloudshapes: 'Cloud Shapes', kite: 'Kite Day',
  launch: 'Rocket Launch', windowrain: 'Rainy Window', porch: 'Porch Light', bdcake: 'Cake',
  bdballoons: 'Name Balloons', bdparade: 'Critter Parade', nyewait: 'New Year Countdown',
  xmas: 'Christmas', nyefireworks: 'New Year Eve Fireworks', nyedrop: 'Ball Drop', newyear: 'Happy New Year', peas: 'Black-Eyed Peas',
  hearts: 'Hearts', lovebirds: 'Love Birds', stpat: 'Pot of Gold', egghunt: 'Egg Hunt', smallflags: 'Small Flags',
  juneteenth: 'Juneteenth Flag', july4: 'Flag and Fireworks', grill: 'Backyard Grill', lawnchair: 'Lawn Chair',
  zeve: 'Lunar New Year Eve',
  pumpkin: 'Jack-o-Lantern', witch: 'Witch', oldglory: 'Old Glory', turkeyrun: 'Turkey Run', pie: 'Pie',
};
for (const animal of ['Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake', 'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig']) {
  TITLES['z' + animal.toLowerCase()] = `Year of the ${animal}`;
  TITLES['day' + animal.toLowerCase()] = `Lunar New Year (${animal})`;
}
// These show only their characters, in the real weather. Each lists the versions it has.
const CASTS = {
  xmas: ['', '_rough', '_snow', '_night', '_rough_night', '_snow_night'],
  ...Object.fromEntries(['lovebirds', 'stpat', 'egghunt', 'smallflags', 'july4', 'grill', 'lawnchair', 'pumpkin',
    'witch', 'oldglory', 'turkeyrun', 'bdballoons', 'bdparade'].map(id => [id, ['']])),
};
// Drawn again for dark rooms, where the panel can't show dim greys.
const NIGHTS = ['puddles', 'frog', 'umbrella', 'treeflash', 'scaredog', 'icicles', 'slider', 'snowman', 'snowpanic', 'fogpines', 'foglights', 'trampoline'];
// Who can drop by in which scene. Listing one twice makes it more likely.
const BY_DAY = ['butterflies', 'jet', 'helicopter', 'rocket', 'stuntplane', 'paperplane', 'bee', 'skydiver', 'redballoon', 'dragonfly', 'blimp', 'drone', 'flyingpig'];
const BY_NIGHT = ['ufocow', 'ufoman', 'ufoback', 'nightjet', 'searchlight', 'satellite', 'comet', 'astronaut', 'batswarm', 'rocket'];
const UNDER_CLOUD = ['ufocow', 'ufoman', 'nightjet', 'searchlight'];
const VISITORS = Object.fromEntries([
  [BY_DAY, ['balloon', 'wildflowers', 'hawk', 'lake', 'banner', 'cardinal', 'longhorn', 'ducks', 'mow', 'train', 'rex', 'pollen', 'bluebonnets', 'roses', 'sunrise', 'sunset', 'puffs', 'flock', 'cloudshapes', 'kite']],
  [BY_NIGHT, ['fireflies', 'armadillo', 'owl', 'meteor', 'possum', 'coyote', 'raccoon', 'bats', 'bigfoot', 'moonpeek', 'sheep', 'sleepymoon']],
  [UNDER_CLOUD, ['nightlid', 'lighthouse']],
].flatMap(([who, ids]) => ids.map(id => [id, who])));
const BIRTHDAYS = ['bdcake', 'bdballoons', 'bdparade'];
const EXACT = { nyedrop: 120, zrooster: 20, xmas: 30 }; // seconds that repeat exactly, so no loop search
const differs = (a, b) => { let n = 0; for (let i = 0; i < a.length; i += 3) if (a[i] !== b[i] || a[i + 1] !== b[i + 1] || a[i + 2] !== b[i + 2]) n++; return n; };

// The scenes never repeat exactly. Look for the two moments, 20 to 60 seconds apart, that match best.
function bestLoop(all) {
  let best = { cost: Infinity };
  for (let a = FADE; a < 20 * FPS; a += 3)
    for (let n = 20 * FPS; n <= 60 * FPS && a + n + 1 < all.length; n++) {
      const cost = differs(all[a], all[a + n]) + n / FPS * .1;
      if (cost < best.cost) best = { cost, a, n };
    }
  return best;
}
function loop(id, when) {
  if (EXACT[id]) return Array.from({ length: EXACT[id] * FPS }, (_, i) => draw(id, i / FPS, when));
  const all = Array.from({ length: 80 * FPS }, (_, i) => draw(id, i / FPS, when));
  const best = bestLoop(all);
  const frames = all.slice(best.a, best.a + best.n);
  // Whatever still differs fades across instead of jumping.
  for (let i = 0; i < FADE; i++) {
    const k = (i + 1) / (FADE + 1), at = best.n - FADE + i, from = frames[at], to = all[best.a - FADE + i];
    frames[at] = from.map((v, j) => v + (to[j] - v) * k);
  }
  return frames;
}

// The same for a cast. Nothing can fade over a see-through background, so whatever still differs
// at the end changes over pixel by pixel. See-through is the colour -1, which no real pixel has.
function castFrame(id, t, mood, night) {
  const { rgb, solid } = drawCast(id, t, mood, night), f = Float32Array.from(rgb);
  solid.forEach((v, p) => { if (!v) f[p * 3] = -1; });
  return f;
}
function castLoop(id, version) {
  const mood = version.match(/rough|snow/)?.[0] ?? '', night = version.endsWith('_night');
  const at = i => castFrame(id, i / FPS, mood, night);
  if (EXACT[id]) return Array.from({ length: EXACT[id] * FPS }, (_, i) => at(i));
  const all = Array.from({ length: 80 * FPS }, (_, i) => at(i));
  const best = bestLoop(all), frames = all.slice(best.a, best.a + best.n);
  for (let i = 0; i < FADE; i++) {
    const k = (i + 1) / (FADE + 1), n = best.n - FADE + i, to = all[best.a - FADE + i];
    frames[n] = frames[n].map((v, j) => ((Math.floor(j / 3) * 37) % 101) / 101 < k ? to[j] : v);
  }
  return frames;
}

function encode(frames, seeThrough = false) {
  let step = 2, key, palette;
  do {
    step *= 2; palette = new Map(seeThrough ? [[-1, 0]] : []);
    const q = v => Math.min(255, Math.round(v / step) * step);
    key = (f, i) => f[i * 3] < 0 ? -1 : q(f[i * 3]) << 16 | q(f[i * 3 + 1]) << 8 | q(f[i * 3 + 2]);
    for (const f of frames) for (let i = 0; i < W * H && palette.size <= 256; i++) { const c = key(f, i); if (!palette.has(c)) palette.set(c, palette.size); }
  } while (palette.size > 256);

  const parts = [Buffer.from(['S', 'C', 'N', seeThrough ? '2' : '1'].map(c => c.charCodeAt(0)).concat(W, H, FPS, palette.size - 1, frames.length & 255, frames.length >> 8))];
  parts.push(Buffer.from([...palette.keys()].flatMap(c => c < 0 ? [0, 0, 0] : [c >> 16, c >> 8 & 255, c & 255])));
  let before = null;
  for (const f of frames) {
    const now = Array.from({ length: W * H }, (_, i) => palette.get(key(f, i))), out = [];
    for (let i = 0, last = 0; i < now.length;) {
      if (before && before[i] === now[i]) { i++; continue; }
      let end = i; // a gap of one or two unchanged pixels is cheaper to repeat than to skip
      for (let j = i; j < now.length && j - i < 255 && j - end < 3; j++) if (!before || before[j] !== now[j]) end = j + 1;
      let skip = i - last;
      for (; skip > 255; skip -= 255) out.push(255, 0);
      out.push(skip, end - i, ...now.slice(i, end)); last = i = end;
    }
    parts.push(Buffer.from([out.length & 255, out.length >> 8]), Buffer.from(out)); before = now;
  }
  return Buffer.concat(parts);
}

const theme = (title, cameo, who) => JSON.stringify({
  name: title, description: cameo.cast ? 'Characters in the real weather, made by tools/scenes/bake.js' : 'Pre-drawn scene, made by tools/scenes/bake.js', background_type: 'none',
  colors: { time: '#F0F0F0', low_temp: '#00CCFF', high_temp: '#FF8C00', condition: '#909090' },
  sun_enabled: false, moon_enabled: false, precipitation: 'none', cameos: who ? [cameo, { name: 'visitors', clips: who, never_mirrored: ['blimp'].filter(v => who.includes(v)) }] : [cameo],
}, null, 2) + '\n';

const dir = arg('--private');
let ids = dir ? BIRTHDAYS : Object.keys(S).filter(id => !BIRTHDAYS.includes(id));
const clip = id => id.startsWith('visit_') && VISITS[id.slice(6)];
if (arg('--only')) ids = arg('--only').split(',');
if (dir) Object.assign(names, JSON.parse(readFileSync(join(dir, 'names.json'), 'utf8')));
const out = dir || REPO;
for (const sub of ['scenes', 'themes']) mkdirSync(join(out, sub), { recursive: true });

let total = 0;
for (const id of ids) {
  if (clip(id)) { // no theme of its own
    const frames = Array.from({ length: clip(id)[0] * FPS }, (_, i) => castFrame(id, i / FPS)), data = encode(frames, true);
    writeFileSync(join(out, 'scenes', id + '.scene'), data);
    total += data.length;
    console.log(id.padEnd(20), `${clip(id)[0].toFixed(1)} s`.padStart(8), `${(data.length / 1024).toFixed(0)} KB`.padStart(8));
    continue;
  }
  if (!TITLES[id]) throw new Error('no title for ' + id);
  if (CASTS[id]) {
    for (const version of CASTS[id]) {
      const frames = castLoop(id, version), data = encode(frames, true);
      writeFileSync(join(out, 'scenes', id + version + '.scene'), data);
      total += data.length;
      console.log((id + version).padEnd(20), `${(frames.length / FPS).toFixed(1)} s`.padStart(8), `${(data.length / 1024).toFixed(0)} KB`.padStart(8));
    }
    writeFileSync(join(out, 'themes', `Scene - ${TITLES[id]}.json`), theme(`Scene - ${TITLES[id]}`, { name: 'layers', cast: id }));
    continue;
  }
  const skies = ['']; // scenes under a daytime sky also get a dusk version
  if (differs(draw(id, 1), draw(id, 1, 'dusk')) > 300) skies.push('dusk');
  if (NIGHTS.includes(id)) skies.push('night');
  for (const when of skies) {
    const file = id + (when && '_' + when), title = `Scene - ${TITLES[id]}${{ dusk: ' (Dusk)', night: ' (Night)' }[when] ?? ''}`;
    const frames = loop(id, when), data = encode(frames);
    writeFileSync(join(out, 'scenes', file + '.scene'), data);
    writeFileSync(join(out, 'themes', title + '.json'), theme(title, { name: 'scene', scene: file }, VISITORS[id]));
    total += data.length;
    console.log(file.padEnd(20), `${(frames.length / FPS).toFixed(1)} s`.padStart(8), `${(data.length / 1024).toFixed(0)} KB`.padStart(8));
  }
}
console.log(`total ${(total / 1048576).toFixed(1)} MB`);
