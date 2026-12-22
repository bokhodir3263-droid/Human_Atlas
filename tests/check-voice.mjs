// Verify the original optical clip with Node alone. If FFmpeg is
// installed, also recompute all 1,000 values using a separate crop pipeline.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';

const file = (name) => new URL('../' + name, import.meta.url);
const json = (name) => JSON.parse(fs.readFileSync(file(name)));
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const movie = json('data/catalog/voice.json');
const source = json('research/sources.json').sources.find((s) => s.id === movie.source);
assert.equal(source.id, 'openhsv');
assert.equal(movie.record, source.url);
assert.equal(movie.version, source.version);
assert(source.license_verified && source.license === movie.license && movie.license === 'CC BY 4.0');
const path = file('data/' + movie.asset);
const bytes = fs.readFileSync(path);
assert.equal(bytes.length, movie.bytes);
assert.equal(movie.sha256, 'c8e7690a154b9554af43bd42d65e57b95b5aa66f010e3a37be14b7a7fa225629');
assert.equal(sha(bytes), movie.sha256);
assert.equal(movie.upstreamMd5, '6d06967d1f09a39aaf9bb90bd5e6efe3');
assert.equal(
  movie.upstream,
  'https://pmc-oa-opendata.s3.amazonaws.com/PMC8253769.1/41598_2021_93149_MOESM2_ESM.mp4',
);

// Only the pinned movie's version-0 ISO BMFF boxes are needed here.
function box(input, tag) {
  const matches = [];
  for (let i = 0; i < input.length; ) {
    const size = input.readUInt32BE(i);
    assert(size >= 8 && i + size <= input.length);
    if (input.toString('ascii', i + 4, i + 8) === tag) matches.push(input.subarray(i + 8, i + size));
    i += size;
  }
  assert.equal(matches.length, 1, tag);
  return matches[0];
}
const track = box(box(bytes, 'moov'), 'trak');
const media = box(track, 'mdia');
assert.equal(box(media, 'hdlr').toString('ascii', 8, 12), 'vide');
assert.equal(movie.audio, false);
const table = box(box(media, 'minf'), 'stbl');
const video = box(box(table, 'stsd').subarray(8), 'avc1');
assert.deepEqual([video.readUInt16BE(24), video.readUInt16BE(26)], [movie.width, movie.height]);
const times = box(table, 'stts'),
  composition = box(table, 'ctts');
const scale = box(media, 'mdhd').readUInt32BE(12);
const delta = times.readUInt32BE(12);
assert.equal(times.readUInt32BE(4), 1);
assert.equal(times.readUInt32BE(8), movie.totalFrames);
assert.equal(scale / delta, movie.fps);
assert.equal(movie.fps, 30);
// Decode order can differ from presentation order because of B frames.
const start = box(box(track, 'edts'), 'elst').readInt32BE(12);
const pts = [];
for (let i = 0; i < composition.readUInt32BE(4); i++) {
  const count = composition.readUInt32BE(8 + i * 8),
    offset = composition.readUInt32BE(12 + i * 8);
  for (let j = 0; j < count; j++) pts.push(pts.length * delta + offset - start);
}
assert.equal(pts.length, 1180);
assert(pts.sort((a, b) => a - b).every((time, i) => time === i * delta));

assert.equal(movie.firstFrame, 180);
assert.equal(movie.lastFrame, 1179);
assert.equal(movie.titleFirstFrame, 16);
assert.equal(movie.titleLastFrame, 164);
assert.equal(movie.startSeconds, movie.firstFrame / movie.fps);
assert.equal(movie.endSecondsExclusive, (movie.lastFrame + 1) / movie.fps);
assert.equal(movie.frameCount, 1000);
assert.equal(movie.lastFrame - movie.firstFrame + 1, movie.frameCount);
assert.equal(movie.captureFps, 4000);
assert.equal(movie.estimatedDurationMs, (movie.frameCount * 1000) / movie.captureFps);
const { x, y, width, height } = movie.roi;
assert.deepEqual([x, y, width, height], [252, 424, 32, 32]);
const size = width * height;
assert.equal(movie.luma.length, movie.frameCount);
assert.equal(
  sha(JSON.stringify(movie.luma)),
  '48775afdff961d249abfa20fab21d8b5938636532138bd515fc47b6e57139fcf',
);
assert(movie.luma.every((v) => Number.isInteger(v * size) && v >= 0 && v <= 255));
for (let i = 0; i < movie.frameCount; i += 50) {
  const chunk = movie.luma.slice(i, i + 50);
  assert(Math.max(...chunk) - Math.min(...chunk) > 30);
  assert(chunk.some((v, j) => v - chunk[j - 1] > 3) && chunk.some((v, j) => chunk[j - 1] - v > 3));
}

const result = spawnSync(
  'ffmpeg',
  [
    '-v',
    'error',
    '-i',
    fileURLToPath(path),
    '-vf',
    'crop=' + [width, height, x, y].join(':') + ',extractplanes=y',
    '-f',
    'rawvideo',
    'pipe:1',
  ],
  { maxBuffer: 2 * 1024 * 1024 },
);
if (result.error?.code === 'ENOENT') {
  console.log('OpenHSV movie, presentation times and trace hash verified. Pixel comparison requires FFmpeg.');
} else {
  assert.equal(result.status, 0, result.stderr?.toString());
  assert.equal(result.stdout.length, size * movie.totalFrames);
  for (const [i, value] of movie.luma.entries()) {
    const first = (i + movie.firstFrame) * size;
    const crop = result.stdout.subarray(first, first + size);
    assert.equal(crop.reduce((a, b) => a + b, 0) / size, value);
  }
  console.log('OpenHSV movie verified · 1,000 image times and luma values checked against decoded pixels');
}
