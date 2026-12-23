// Packs the interface typeface for the web: Jost, an open font under the SIL Open Font License 1.1.
//   node pipeline/build-font.mjs <Jost.ttf>
// The outlines, weights and spacing stay as published. Two code points that Uzbek needs, U+02BB and
// U+02BC, point to the quotation marks that the font already draws, and the empty signature is left out.
// The result is app/fonts/jost.woff2 with the license beside it.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import zlib from 'node:zlib';

const source = '6343b70971000b04c5d401c96ae08ce371086135e999d5e1e1413039c0213076'; // version 3.710
const extra = [
  [0x02bb, 0x2018],
  [0x02bc, 0x2019],
];
const file = fs.readFileSync(process.argv[2]);
assert.equal(createHash('sha256').update(file).digest('hex'), source, 'Use Jost 3.710, the variable TrueType file.');

const tables = new Map();
for (let i = 0; i < file.readUInt16BE(4); i++) {
  const at = 12 + i * 16,
    start = file.readUInt32BE(at + 8);
  tables.set(file.toString('latin1', at, at + 4), file.subarray(start, start + file.readUInt32BE(at + 12)));
}
tables.delete('DSIG');

// Read the character map, add the two letters and write it back as one format 4 table.
const glyphs = new Map(),
  cmap = tables.get('cmap');
for (let i = 0; i < cmap.readUInt16BE(2); i++) {
  const at = cmap.readUInt32BE(8 + i * 8);
  if (cmap.readUInt16BE(at) !== 4) continue;
  const n = cmap.readUInt16BE(at + 6) / 2,
    word = (k) => cmap.readUInt16BE(at + 14 + k * 2);
  for (let s = 0; s < n; s++) {
    const [end, start, delta, offset] = [word(s), word(n + 1 + s), word(2 * n + 1 + s), word(3 * n + 1 + s)];
    for (let c = start; c <= end && c < 0xffff; c++) {
      const g = offset ? word(3 * n + 1 + s + offset / 2 + c - start) : c;
      if (g) glyphs.set(c, (g + delta) & 0xffff);
    }
  }
}
for (const [to, from] of extra) glyphs.set(to, glyphs.get(from));
const runs = [];
for (const [c, g] of [...glyphs].sort((a, b) => a[0] - b[0])) {
  const last = runs.at(-1);
  if (last && last.end === c - 1 && last.delta === ((g - c) & 0xffff)) last.end = c;
  else runs.push({ start: c, end: c, delta: (g - c) & 0xffff });
}
runs.push({ start: 0xffff, end: 0xffff, delta: 1 });
const words = (list) => {
  const b = Buffer.alloc(list.length * 2);
  list.forEach((v, i) => b.writeUInt16BE(v, i * 2));
  return b;
};
const n = runs.length,
  power = 2 ** Math.floor(Math.log2(n));
const map = words([4, 16 + n * 8, 0, n * 2, power * 2, Math.log2(power), (n - power) * 2, ...runs.map((r) => r.end), 0, ...runs.map((r) => r.start), ...runs.map((r) => r.delta), ...runs.map(() => 0)]);
tables.set('cmap', Buffer.concat([words([0, 2, 0, 3, 0, 20, 3, 1, 0, 20]), map]));

// WOFF2 without the optional outline transform, which every browser reads.
const known = 'cmap head hhea hmtx maxp name OS/2 post cvt  fpgm glyf loca prep CFF  VORG EBDT EBLC gasp hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT CBLC COLR CPAL SVG  sbix acnt avar bdat bloc bsln cvar fdsc feat fmtx fvar gvar hsty just lcar mort morx opbd prop trak Zapf Silf Glat Gloc Feat Sill'.match(/.{4}(?: |$)/g).map((t) => t.slice(0, 4));
const base128 = (v) => {
  const out = [v & 127];
  while ((v >>>= 7)) out.unshift((v & 127) | 128);
  return Buffer.from(out);
};
const list = [...tables].sort(([a], [b]) => (a < b ? -1 : 1));
// The outlines must be followed directly by their index.
list.splice(list.findIndex(([t]) => t === 'glyf') + 1, 0, ...list.splice(list.findIndex(([t]) => t === 'loca'), 1));
const directory = Buffer.concat(
  list.flatMap(([tag, data]) => {
    const index = known.indexOf(tag),
      plain = tag === 'glyf' || tag === 'loca' ? 3 << 6 : 0;
    return [index < 0 ? Buffer.concat([Buffer.from([63]), Buffer.from(tag, 'latin1')]) : Buffer.from([index | plain]), base128(data.length)];
  }),
);
const body = zlib.brotliCompressSync(Buffer.concat(list.map(([, d]) => d)), {
  params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11, [zlib.constants.BROTLI_PARAM_MODE]: zlib.constants.BROTLI_MODE_FONT, [zlib.constants.BROTLI_PARAM_LGWIN]: 22 },
});
const pad = (len) => (4 - (len % 4)) % 4;
const size = 48 + directory.length + body.length;
const head = Buffer.alloc(48);
head.write('wOF2', 'latin1');
file.copy(head, 4, 0, 4);
head.writeUInt32BE(size + pad(size), 8);
head.writeUInt16BE(list.length, 12);
head.writeUInt32BE(12 + list.length * 16 + list.reduce((s, [, d]) => s + d.length + pad(d.length), 0), 16);
head.writeUInt32BE(body.length, 20);
head.writeUInt16BE(3, 24);
head.writeUInt16BE(710, 26);
const out = Buffer.concat([head, directory, body, Buffer.alloc(pad(size))]);
fs.writeFileSync(new URL('../app/fonts/jost.woff2', import.meta.url), out);
console.log(glyphs.size + ' characters, ' + out.length + ' bytes, sha256 ' + createHash('sha256').update(out).digest('hex'));
