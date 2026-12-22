// Offline. Verify presentation order in the MP4 itself. With FFmpeg present
// also decode the entire clip and, if cached, compare the published figure.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const path = (name) => fileURLToPath(new URL('../' + name, import.meta.url));
const json = (name) => JSON.parse(readFileSync(path(name)));
const sha = (data) => createHash('sha256').update(data).digest('hex');
const movie = json('data/catalog/airway.json');
const source = json('research/sources.json').sources.find((s) => s.id === movie.source);
assert.equal(source.id, 'airway');
assert.equal(movie.id, source.id);
assert.equal(source.url, 'https://doi.org/10.1186/s13023-020-01483-9');
assert.equal(movie.record, source.url);
assert.equal(movie.version, source.version);
assert.equal(movie.license, source.license);
assert(source.license_verified && source.license === 'CC BY 4.0' && source.used_in_atlas === 'bundled');
assert.equal(movie.upstreamSha256, '5fe7ad661f4ab82e28c8028f1b7c127b48d8f2722681fda444b852e4b84b5843');
assert.equal(movie.figureSha256, '524836392d8d7a36ecf54fbbed85a0cc9a895817fd8f478bc2c77e13b9f24c0f');
assert.equal(movie.sourceDecodedSha256, 'ade32e44d8dfddfcb924dd5a4c00f0485e9e14ec235478f8c1ebe4ccddc169e8');
assert.equal(movie.decodedSha256, movie.sourceDecodedSha256);
assert.match(movie.disclosure, /five-month-old/);
assert.match(movie.disclosure, /tracheobronchomalacia/);
assert.match(movie.timing, /closest visual matches/);
assert.equal(movie.asset, 'airway/bronchus.mp4');
const file = path('data/' + movie.asset);
const bytes = readFileSync(file);
assert.equal(bytes.length, movie.bytes);
assert.equal(sha(bytes), movie.sha256);
assert.equal(movie.sha256, 'f125d7d68819d694f5f3a839e9a87d64e54b73ecfa7238ddab1e33790b3d4edf');
assert.equal(movie.audio, false);
assert(!('captureFps' in movie || 'poster' in movie || 'estimatedDurationMs' in movie));
assert.deepEqual([movie.totalFrames, movie.frameCount, movie.firstFrame, movie.lastFrame], [481, 481, 0, 480]);
assert.deepEqual([movie.sourceFrames, movie.sourceFirstFrame, movie.sourceLastFrame], [481, 0, 480]);
assert.deepEqual([movie.startSeconds, movie.endSecondsExclusive, movie.fps], [0, 481 / 24, 24]);
assert.equal(movie.sourceStartSeconds, movie.startSeconds);
assert.equal(movie.sourceEndSecondsExclusive, movie.endSecondsExclusive);
assert.deepEqual([movie.width, movie.height], [1280, 720]);
assert.deepEqual(movie.displayRect, { x: 406, y: 120, width: 480, height: 480 });
assert.deepEqual(movie.roi, { x: 630, y: 344, width: 32, height: 32 });
assert.equal(movie.luma.length, movie.frameCount);
assert.equal(sha(JSON.stringify(movie.luma)), '3b19f94493fe29af30f608fc6fc4e9426ba505b4c5c3b05cb633b7a5b2c3daa9');
assert.deepEqual(movie.observations.map((m) => [m.figure, m.label, m.frame, m.runnerUpFrame]), [
  ['3a', 'Inspiration', 305, 313],
  ['3b', 'Expiration', 266, 265],
]);
for (const m of movie.observations) {
  assert.equal(m.seconds, m.frame / 24);
  assert.equal(m.pixels, 23581);
  assert.deepEqual(m.offset, [0, 0]);
  assert(m.correlation > 0.998 && m.correlation > m.runnerUpCorrelation);
  assert(m.rmseGray > 0 && m.rmseGray < 3);
  assert(m.detailCorrelation > 0.94 && m.detailCorrelation > m.detailRunnerUpCorrelation);
}

function box(data, type) {
  const found = [];
  for (let i = 0; i < data.length;) {
    const n = data.readUInt32BE(i);
    assert(n >= 8 && i + n <= data.length);
    if (data.toString('ascii', i + 4, i + 8) === type) found.push(data.subarray(i + 8, i + n));
    i += n;
  }
  assert.equal(found.length, 1, type);
  return found[0];
}
const moov = box(bytes, 'moov'), track = box(moov, 'trak'), media = box(track, 'mdia');
assert.equal(box(media, 'hdlr').toString('ascii', 8, 12), 'vide');
assert.equal(box(box(box(moov, 'udta'), 'meta').subarray(4), 'ilst').length, 0);
const table = box(box(media, 'minf'), 'stbl');
const avc = box(box(table, 'stsd').subarray(8), 'avc1');
assert.deepEqual([avc.readUInt16BE(24), avc.readUInt16BE(26)], [movie.width, movie.height]);
assert.equal(box(avc.subarray(78), 'colr').toString('hex'), '6e636c7800010001000100');
const mdhd = box(media, 'mdhd'), times = box(table, 'stts');
assert.equal(mdhd.readUInt32BE(12), 24000);
assert.equal(times.readUInt32BE(4), 1);
assert.equal(times.readUInt32BE(8), 481);
assert.equal(times.readUInt32BE(12), 1000);
const start = box(box(track, 'edts'), 'elst').readInt32BE(12);
const ctts = box(table, 'ctts'), pts = [];
for (let i = 0; i < ctts.readUInt32BE(4); i++) {
  const count = ctts.readUInt32BE(8 + i * 8), offset = ctts.readUInt32BE(12 + i * 8);
  for (let j = 0; j < count; j++) pts.push(pts.length * 1000 + offset - start);
}
assert.equal(pts.length, movie.frameCount);
assert(pts.sort((a, b) => a - b).every((t, i) => t === i * 1000));

const ffmpeg = (input, args) => spawnSync('ffmpeg', [
  '-v', 'error', '-xerror', '-i', input, '-map', '0:v:0', ...args, 'pipe:1',
], { maxBuffer: 24 * 1024 * 1024 });
const crop = ffmpeg(file, ['-vf', 'crop=64:64:614:328,extractplanes=y', '-f', 'rawvideo']);
if (crop.error?.code === 'ENOENT') {
  console.log('Verified bronchoscopy, presentation times and hashes. Pixel checks require FFmpeg.');
} else {
  assert.equal(crop.status, 0, crop.stderr?.toString());
  assert.equal(crop.stdout.length, 64 * 64 * movie.frameCount);
  for (const [i, mean] of movie.luma.entries()) {
    let sum = 0;
    for (let row = 16; row < 48; row++) {
      const offset = i * 4096 + row * 64;
      for (let col = 16; col < 48; col++) sum += crop.stdout[offset + col];
    }
    assert.equal(sum / 1024, mean);
  }
  const full = ffmpeg(file, ['-pix_fmt', 'yuv420p', '-f', 'hash', '-hash', 'sha256']);
  assert.equal(full.status, 0, full.stderr?.toString());
  assert.equal(full.stdout.toString().trim(), 'SHA256=' + movie.sourceDecodedSha256);
  console.log('Verified original decoded pixels, all 481 timestamps and every airway luma value.');
  const reference = path('pipeline/.cache/airway/13023_2020_1483_Fig3_HTML.jpg');
  if (existsSync(reference)) comparePanels(reference);
}

function comparePanels(reference) {
  // Independent fixed-position search. The builder additionally checks 49
  // offsets, a smaller mask and spatial detail before accepting each match.
  assert.equal(sha(readFileSync(reference)), movie.figureSha256);
  const figure = ffmpeg(reference, ['-pix_fmt', 'gray', '-f', 'rawvideo']).stdout;
  const frames = ffmpeg(file, ['-vf',
    'crop=432:442:430:136,scale=208:190:flags=area,format=yuv420p,extractplanes=y', '-f', 'rawvideo']).stdout;
  assert.equal(figure.length, 231 * 709);
  assert.equal(frames.length, 481 * 208 * 190);
  for (const observation of movie.observations) {
    const center = observation.figure === '3a' ? 178 : 535;
    const samples = [], target = [];
    for (let y = -95; y < 95; y++) for (let x = -104; x < 104; x++) {
      if ((x / 104) ** 2 + (y / 95) ** 2 >= 0.76) continue;
      samples.push((y + 95) * 208 + x + 104);
      target.push(figure[(115 + y) * 709 + center + x]);
    }
    const n = samples.length;
    assert.equal(n, observation.pixels);
    const mean = target.reduce((a, b) => a + b, 0) / n;
    const variance = target.reduce((s, t) => s + (t - mean) ** 2, 0);
    const scores = [];
    for (let i = 0; i < movie.frameCount; i++) {
      let sum = 0, square = 0, product = 0;
      for (let j = 0; j < n; j++) {
        const v = frames[i * 208 * 190 + samples[j]];
        sum += v;
        square += v * v;
        product += (target[j] - mean) * v;
      }
      scores.push(product / Math.sqrt((square - sum * sum / n) * variance));
    }
    const best = Math.max(...scores);
    assert.equal(scores.indexOf(best), observation.frame);
    assert(Math.abs(best - observation.correlation) < 0.00001);
    assert(Math.abs(Math.sqrt((1 - best * best) * variance / n) - observation.rmseGray) < 0.01);
  }
  console.log('Reproduced both Figure 3 visual matches against the cached journal image.');
}
