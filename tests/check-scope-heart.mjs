// Offline, with no preview. When FFmpeg is present, decode all pixels and
// independently recompute the trace from the central square.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const file = (name) => new URL('../' + name, import.meta.url);
const json = (name) => JSON.parse(readFileSync(file(name)));
const sha = (input) => createHash('sha256').update(input).digest('hex');
const clip = json('data/catalog/scope-heart.json');
const source = json('research/sources.json').sources.find((s) => s.id === clip.source);
assert.equal(clip.id, 'scope-heart');
assert.equal(clip.source, clip.id);
assert.equal(clip.record, 'https://doi.org/10.3390/jcm12196325');
assert.equal(source.url, clip.record);
assert.equal(source.version, clip.version);
assert.equal(source.license, clip.license);
assert(clip.license === 'CC BY 4.0' && source.license_verified && source.used_in_atlas === 'bundled');
assert.equal(clip.upstream, 'https://pmc-oa-opendata.s3.amazonaws.com/PMC10573272.1/jcm-12-06325-s001.zip');
assert.equal(clip.upstreamSha256, '245db09b2e4304246160571e0008ca5346b0a8a06debcb6f3962eb208a7bcbb3');
assert.equal(clip.member, 'jcm-2564655-supplementary.mp4');
assert.equal(clip.memberSha256, '66e7428527f401b92063db072f15eeebde39ea4dfc247b7d31231c15f5b43bb9');
assert.equal(clip.sourceDecodedSha256, '1a076287b5f488b483b3a95df889923558ecd94a23ad2f10adcb6caf83ba7d3d');
assert.deepEqual([clip.sourceFrames, clip.sourceFirstFrame, clip.sourceLastFrame], [5051, 696, 827]);
assert.deepEqual([clip.sourceStartSeconds, clip.sourceEndSecondsExclusive], [23.2, 27.6]);
assert.deepEqual([clip.firstFrame, clip.lastFrame, clip.frameCount, clip.totalFrames], [0, 131, 132, 132]);
assert.deepEqual([clip.width, clip.height, clip.fps], [1920, 1080, 30]);
assert.equal(clip.frameCount, clip.sourceLastFrame - clip.sourceFirstFrame + 1);
assert.equal(clip.startSeconds, 0);
assert.equal(clip.endSecondsExclusive, clip.frameCount / clip.fps);
assert.equal(clip.audio, false);
assert.equal(clip.pixelFormat, 'yuv420p');
assert(!('captureFps' in clip || 'estimatedDurationMs' in clip || 'poster' in clip));
assert.match(clip.disclosure, /surgical footage/);
assert.match(clip.method, /on bypass/);
assert.match(clip.measurement, /cannot measure pulse/);
assert.equal(clip.asset, 'scope-heart/appendage.mp4');
const path = file('data/' + clip.asset);
const bytes = readFileSync(path);
assert.equal(bytes.length, clip.bytes);
assert.equal(sha(bytes), clip.sha256);
assert.equal(clip.sha256, '960773ca6a4590a6641a03a679ece866106a86d15c57d7aef8a8c0d1a5d6f20e');

// Single-track MP4, no composition offsets. No source subtitle, audio, hidden
// lead-in frames or H.264 user data may survive the extraction.
function boxes(data, type) {
  const found = [];
  for (let i = 0; i < data.length;) {
    const size = data.readUInt32BE(i);
    assert(size >= 8 && i + size <= data.length);
    if (data.toString('ascii', i + 4, i + 8) === type) found.push(data.subarray(i + 8, i + size));
    i += size;
  }
  return found;
}
function box(data, type) {
  const matches = boxes(data, type);
  assert.equal(matches.length, 1, type);
  return matches[0];
}
const moov = box(bytes, 'moov'), track = box(moov, 'trak'), media = box(track, 'mdia');
assert.equal(box(media, 'hdlr').toString('ascii', 8, 12), 'vide');
assert.equal(box(box(track, 'edts'), 'elst').readInt32BE(12), 0);
assert.equal(box(box(box(moov, 'udta'), 'meta').subarray(4), 'ilst').length, 0);
const table = box(box(media, 'minf'), 'stbl');
const avc = box(box(table, 'stsd').subarray(8), 'avc1');
assert.deepEqual([avc.readUInt16BE(24), avc.readUInt16BE(26)], [clip.width, clip.height]);
// nclx 1/1/1 with full_range_flag=0 means limited-range BT.709.
assert.equal(box(avc.subarray(78), 'colr').toString('hex'), '6e636c7800010001000100');
const mdhd = box(media, 'mdhd'), times = box(table, 'stts');
assert.equal(mdhd.readUInt32BE(12), 600);
assert.equal(mdhd.readUInt32BE(16), 2640);
assert.equal(times.readUInt32BE(4), 1);
assert.equal(times.readUInt32BE(8), 132);
assert.equal(times.readUInt32BE(12), 20);
assert.equal(boxes(table, 'ctts').length, 0);
const sizes = box(table, 'stsz'), data = box(bytes, 'mdat');
assert.equal(sizes.readUInt32BE(8), clip.frameCount);
let pos = 0;
for (let frame = 0; frame < clip.frameCount; frame++) {
  const end = pos + sizes.readUInt32BE(12 + 4 * frame);
  assert(end > pos && end <= data.length);
  while (pos < end) {
    const n = data.readUInt32BE(pos);
    const type = data[pos + 4] & 31;
    assert(n > 0 && (type === 1 || type === 5));
    if (pos === 0) assert.equal(type, 5);
    pos += n + 4;
  }
  assert.equal(pos, end);
}
assert.equal(pos, data.length);
for (const channel of ['Y', 'Cb', 'Cr']) {
  const q = clip.quality[channel];
  assert(q.meanAbsoluteError < 0.5 && Math.abs(q.meanSignedError) < 0.1);
  assert(q.maxAbsoluteError <= 16 && q.psnrDb > 50);
}
assert.deepEqual(clip.roi, { x: 944, y: 524, width: 32, height: 32 });
assert.equal(clip.luma.length, 132);
assert.equal(sha(JSON.stringify(clip.luma)), '88926ff872ed69023465f1cec4d7d79e42b6b2032670d70eb365a4b26913481f');
const decode = (args) => spawnSync('ffmpeg', [
  '-v', 'error', '-xerror', '-i', fileURLToPath(path), '-map', '0:v:0', ...args, 'pipe:1',
]);
const crop = decode(['-vf', 'crop=32:32:944:524,extractplanes=y', '-f', 'rawvideo']);
if (crop.error?.code === 'ENOENT') {
  console.log('Verified the silent cardiac excerpt and metadata. FFmpeg unavailable for pixel checks.');
} else {
  assert.equal(crop.status, 0, crop.stderr?.toString());
  assert.equal(crop.stdout.length, 1024 * clip.frameCount);
  for (const [i, mean] of clip.luma.entries()) {
    const patch = crop.stdout.subarray(i * 1024, (i + 1) * 1024);
    assert.equal(mean, patch.reduce((a, b) => a + b, 0) / 1024);
  }
  const full = decode(['-pix_fmt', 'yuv420p', '-f', 'hash', '-hash', 'sha256']);
  assert.equal(full.status, 0, full.stderr?.toString());
  assert.equal(full.stdout.toString().trim(), 'SHA256=' + clip.decodedSha256);
  console.log('Verified all 132 cardiac frames, timestamps, BT.709 tags, silent track and fixed-square luma.');
}
