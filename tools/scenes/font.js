// Reads the clock's 4x6 font: character -> [advance, width, height, x offset, y offset, rows of bits].
import { readFileSync } from 'node:fs';

const glyphs = {};
let code, advance, box, rows;
for (const line of readFileSync(new URL('../../fonts/4x6.bdf', import.meta.url), 'latin1').split(/\r?\n/)) {
  const [key, ...v] = line.trim().split(/\s+/);
  if (key === 'ENCODING') code = +v[0];
  else if (key === 'DWIDTH') advance = +v[0];
  else if (key === 'BBX') box = v.map(Number);
  else if (key === 'BITMAP') rows = [];
  else if (key === 'ENDCHAR') { glyphs[String.fromCharCode(code)] = [advance, ...box, rows]; rows = null; }
  else if (rows && key) rows.push(parseInt(key, 16) >> (key.length * 4 - box[0]));
}
export const FONTS = { s: glyphs };
