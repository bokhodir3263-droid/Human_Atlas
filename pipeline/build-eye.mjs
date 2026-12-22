// Human optical surfaces adapted from Geoffrey Karl Aguirre's MIT-licensed
// gkaModelEye. Copyright (c) 2018 Geoffrey Karl Aguirre. See data/eye/LICENSE.md.
// Rebuild with node pipeline/build-eye.mjs after installing pipeline dependencies.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { inflateSync } from 'node:zlib';
import { Document, NodeIO } from '@gltf-transform/core';
import { KHRDracoMeshCompression as Draco } from '@gltf-transform/extensions';
import draco from 'draco3dgltf';

const root = fileURLToPath(new URL('../', import.meta.url));
const revision = '15cabea5e050c5cded9a31bed64b9e66e74c2f93';
const source = 'gka-eye';
const url = 'https://github.com/gkaguirrelab/gkaModelEye/tree/' + revision;
const cache = path.join(root, 'pipeline/.cache/eye/gkaModelEye');
const output = path.join(root, 'data/eye');
const hash = (b) => createHash('sha256').update(b).digest('hex');
const inputs = {
  LICENSE: 'fcee7033521eac69c5444643bd1419fd639689f5b5f974d6fdd8758f5d1fb859',
  'model/eye/modelEyeParameters.m': 'b48d6fdf81eca24e7d6fde2f590b4313f29b4fd1f32ce89cf9284a1c85a290ff',
  'model/eye/returnRefractiveIndex.m': '4eef10240fcd0ee0065acdd2429e14a2fffa7234ba65d9ef2fd76252e1617446',
  'model/eye/species/+human/cornea.m': 'aa8943c39afcf3956b0f2d8523e81e1313eac01c2a43fb7789583d54f9c726ef',
  'model/eye/species/+human/iris.m': 'd2b1812e488850ab34a81dd48ef0c87de1f225e8aa2bbfb76f731fb662c90a0e',
  'model/eye/species/+human/stop.m': 'cc5e1087bdba658ad5cc65c82eb369e493244c61c44f4c69ba736999acc4a0b8',
  'model/eye/species/+human/derivedParams.mat':
    '159a44261fa5c7cde69bd0de08d4cf4986af70a827150fa8e05e94ec802916da',
  'model/eye/species/+human/lens.m': 'aec6c73fee3399fd83b9d575c1ea34d8bfebb5a9c87d4e3b5f77a5fb3f4379a4',
  'model/eye/species/+human/retina.m': '120ede660570fb1a32edebd1bfd24bc664ff044296f7c54ece2c127a283559a0',
  'model/project/stages/addStopPerimeter.m': 'f93061b0509f0bcbd97ed9d20bec05158e57d82af97bf01503be4c7a7d514769',
  'model/calc/calcNavarroD.m': '03fcdfb471c0f9151e167634767584f1e2c7f6b65fbdcc38f5bbb2bd00197fbc',
  'demo/twitter/t01_cornealRefraction.m': 'c28ec0e8ffbb56ba1db5cd18f8dd4a876eb3d5a316564d56a49ed505e2c72158',
  'demo/twitter/t12_eyePoseSearch.m': '6d82a34a3a741bf28bb5d3c8926ecb6c60310428faf3b845620ec27b86ce5f10',
};
for (const [name, sha] of Object.entries(inputs)) {
  const file = path.join(cache, name);
  if (!fs.existsSync(file)) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const bytes = execFileSync('curl', [
      '-fsSL',
      '--retry',
      '3',
      'https://raw.githubusercontent.com/gkaguirrelab/gkaModelEye/' + revision + '/' + name,
    ]);
    assert.equal(hash(bytes), sha, name);
    fs.writeFileSync(file, bytes);
  }
  assert.equal(hash(fs.readFileSync(file)), sha, name);
}
const reg = JSON.parse(fs.readFileSync(path.join(root, 'research/sources.json')));
assert(
  reg.sources.some(
    (r) => r.id === source && r.version === revision && r.license === 'MIT' && r.license_verified,
  ),
);

// Coordinates in mm. Depth x increases posteriorly from the anterior corneal
// vertex. y is horizontal in the ray trace. Three.js positions are in metres.
const age = 18,
  wavelength = 555,
  axialLength = 23.58;
const irisDepth = 3.9,
  irisRadius = 5.55,
  lensCentre = 5.2;
const retina = { axial: 10.148, horizontal: 11.455, vertical: 11.365, start: 7 };
const corneaAxis = 14.26 / (1 + -3.9 * -0.002831402831403);
const sag =
  (a, b, c, offset) =>
  (u, v = 0) =>
    offset + a * (1 - Math.sqrt(1 - (u / b) ** 2 - (v / c) ** 2));
const anterior = sag(
  corneaAxis,
  Math.sqrt((corneaAxis * 337.5) / 43.399),
  Math.sqrt((corneaAxis * 337.5) / 44.33653846),
  0,
);
const posterior = sag(13.7716, 9.3027, 9.3027, 0.55);
const tear = (y) => anterior(y) - 0.005;

// The pinned MATLAB v5 file contains the four ellipse coefficients at offset
// 176 of its zlib payload. Use its fitted values, not the bootstrap defaults.
const payload = inflateSync(
  fs.readFileSync(path.join(cache, 'model/eye/species/+human/derivedParams.mat')).subarray(136),
);
assert.equal(payload.toString('ascii', 80, 95), 'stopEccenParams');
const stop = [176, 184, 192, 200].map((i) => payload.readDoubleLE(i));
function aperture(r) {
  const [a, b, c, d] = stop;
  const e = (Math.tanh((r + a) * b) + c) * d;
  const angle = e > 0 ? (3 * Math.PI) / 7 : 0;
  const ratio = (1 - e * e) ** 0.25;
  // Polar radius of an ellipse with area pi * r².
  return (theta) => r / Math.hypot(Math.cos(theta - angle) * ratio, Math.sin(theta - angle) / ratio);
}

const n = (a, b, c, d) => a + b / wavelength ** 2 + c / wavelength ** 4 + d / wavelength ** 6;
const media = {
  air: 1,
  tears: n(1.321631, 6.070796e3, -7.062305e8, 6.147861e13),
  cornea: n(1.362994, 6.009687e3, -6.76076e8, 5.90845e13),
  aqueous: n(1.323031, 6.070796e3, -7.062305e8, 6.147861e13),
  edge: n(1.356086, 6.428455e3, -6.023738e8, 5.824149e13),
  core: n(1.40965 + 3.55e-4 * age - 7.5e-6 * age, 6.521218e3, -6.11066e8, 5.908191e13),
  vitreous: n(1.323757, 5.56024e3, -5.817391e8, 5.03681e13),
};

function lensFor(d) {
  const thickness = 2.93 + 0.0236 * age + (0.058 - 0.0005 * age) * d;
  function cap(radius, q, depth, sign) {
    const a = Math.abs(radius / (q - 1)),
      b = Math.abs(radius) / Math.sqrt(Math.abs(q - 1));
    return (r, scale = 1) => lensCentre + sign * scale * (depth - a * (Math.hypot(1, r / (b * scale)) - 1));
  }
  const front = cap(1 / (1 / (12.7 - 0.058 * age) + 0.0077 * d), -4 - 0.5 * d, 0.4 * thickness, -1);
  const back = cap(1 / (-1 / (4 - 0.013 * age) - 0.0043 * d), -2.5, 0.6 * thickness, 1);
  const surfaces = [
    [tear, media.tears],
    [anterior, media.cornea],
    [posterior, media.aqueous],
    [front, media.edge],
  ];
  const steps = 21;
  const gradient = (i) => media.edge + (i / steps) * (media.core - media.edge);
  for (let i = 0; i < steps; ++i) {
    const k = Math.sqrt(1 - i / (2 * steps));
    surfaces.push([(y) => front(y, k), gradient(i + 1)]);
  }
  for (let i = steps - 1; i >= 0; --i) {
    const k = Math.sqrt(1 - i / (2 * steps));
    surfaces.push([(y) => back(y, k), gradient(i)]);
  }
  surfaces.push([back, media.vitreous]);
  return { d, front, back, thickness, surfaces };
}

function trace(lens, demand, height) {
  let angle = Math.atan((height * demand) / 1000),
    index = media.air;
  let x = -5,
    y = height + x * Math.tan(angle);
  const points = [[x, y]];
  for (const [surface, next] of lens.surfaces) {
    const slope = Math.tan(angle);
    // Fixed point solve for the next surface intersection. These near-axis
    // rays cross every shell. Reject misses, reversals or critical angles.
    let z = surface(y);
    for (let i = 0; i < 12; ++i) z = surface(y + slope * (z - x));
    assert(z >= x - 1e-9 && Number.isFinite(z), 'Ray travelled backwards');
    y += slope * (z - x);
    x = z;
    assert(Math.abs(x - surface(y)) < 1e-9);
    const eps = 1e-5;
    const normal = -Math.atan((surface(y + eps) - surface(y - eps)) / (2 * eps));
    angle = normal + Math.asin((index / next) * Math.sin(angle - normal));
    assert(Number.isFinite(angle));
    index = next;
    points.push([x, y]);
  }
  const slope = Math.tan(angle);
  const focus = x - y / slope;
  let end = axialLength;
  for (let i = 0; i < 8; ++i) {
    const r = (y + slope * (end - x)) / retina.horizontal;
    end = axialLength - retina.axial * (1 - Math.sqrt(1 - r * r));
  }
  points.push([end, y + slope * (end - x)]);
  return { focus, points };
}

function solve(demand) {
  // Solve with one of the symmetric near-axis rays. D controls the Navarro
  // equations but is NOT the accommodative demand in dioptres.
  let lo = -9,
    hi = 9;
  for (let i = 0; i < 40; ++i) {
    const d = (lo + hi) / 2;
    if (trace(lensFor(d), demand, 0.25).focus > axialLength) lo = d;
    else hi = d;
  }
  return lensFor((hi + lo) / 2);
}

// All optics are computed before bundling. The app only switches between
// sampled solutions, so a scrub never triggers a ray solver or network call.
const round = (x) => +x.toFixed(6);
const sample = (count, fn) => Array.from({ length: count + 1 }, (_, i) => fn(i / count));
const crossSection = (r, front, back) =>
  sample(32, (t) => [round(t * r), round(front(t * r)), round(back(t * r))]);
function bundle(lens, demandD, radius) {
  const traces = [0.25, 0.95, 1.75].map((h) => trace(lens, demandD, h));
  const paths = traces.map(({ points }) => {
    const [[x1, y1], [x2, y2]] = points.slice(3, 5);
    assert(y1 + ((irisDepth - x1) * (y2 - y1)) / (x2 - x1) < radius);
    // Keep both outer faces and every fourth shell for the small section.
    return points.filter((_, i) => i <= 4 || i % 4 === 0 || i >= points.length - 2).map((p) => p.map(round));
  });
  return { demandD, focusMm: round(traces[0].focus), paths };
}

const io = new NodeIO().registerExtensions([Draco]).registerDependencies({
  'draco3d.decoder': await draco.createDecoderModule(),
  'draco3d.encoder': await draco.createEncoderModule(),
});
const segments = 96;

// Link ordered circular/elliptical sections with unique shared vertices.
// A one-point section is a pole. Avoid degenerate polar triangles.
function mesh(doc, scene, buffer, name, title, rings, flip = false) {
  const pos = [],
    index = [],
    uv = [];
  let prev = [];
  for (const section of rings) {
    const ring = [];
    for (let j = 0; j < segments; ++j) {
      const [x, y, depth, u, v] = section((j * 2 * Math.PI) / segments);
      ring.push(pos.length / 3);
      pos.push(x / 1000, y / 1000, (axialLength / 2 - depth) / 1000);
      if (u !== undefined) uv.push(u, v);
      if (x === 0 && y === 0) break;
    }
    if (prev.length)
      for (let j = 0; j < segments; ++j) {
        const a = prev[j % prev.length],
          b = prev[(j + 1) % prev.length];
        const c = ring[j % ring.length],
          d = ring[(j + 1) % ring.length];
        if (c !== d) index.push(a, c, d);
        if (a !== b) index.push(a, d, b);
      }
    prev = ring;
  }
  if (flip) index.reverse();
  const acc = (type, data) => doc.createAccessor().setBuffer(buffer).setType(type).setArray(data);
  const primitive = doc
    .createPrimitive()
    .setAttribute('POSITION', acc('VEC3', Float32Array.from(pos)))
    .setIndices(acc('SCALAR', Uint16Array.from(index)));
  if (uv.length) primitive.setAttribute('TEXCOORD_0', acc('VEC2', Float32Array.from(uv)));
  const key = 'eye-' + name;
  scene.addChild(
    doc.createNode(key).setMesh(doc.createMesh(key).addPrimitive(primitive)).setExtras({ name: key }),
  );
  return { key, title, labels: [name], triangles: index.length / 3 };
}

function capped(r, front, back) {
  const ring = (t, surface) => (theta) => {
    const x = t * r * Math.cos(theta),
      y = t * r * Math.sin(theta);
    return [x, y, surface(x, y)];
  };
  // Display rims join the bounded profiles. They are not optical surfaces.
  return [...sample(24, (t) => ring(t, front)), ...sample(24, (t) => ring(1 - t, back))];
}

async function encode(lens, radius, suffix) {
  const doc = new Document(),
    buffer = doc.createBuffer(),
    scene = doc.createScene();
  doc.getRoot().getAsset().copyright =
    'Adapted from gkaModelEye, Copyright (c) 2018 Geoffrey Karl Aguirre. MIT, see LICENSE.md. Iris photo by Ylem, public domain.';
  const part = (...args) => mesh(doc, scene, buffer, ...args);
  const cap = (fn) => (x, y) => fn(Math.hypot(x, y));
  const angle = Math.acos((retina.start - axialLength + retina.axial) / retina.axial);
  const parts = [
    part('cornea', 'Cornea', capped(irisRadius, anterior, posterior)),
    part(
      'iris',
      'Iris',
      sample(12, (t) => (theta) => {
        const r = (1 - t) * radius(theta) + t * irisRadius;
        const x = Math.cos(theta),
          y = Math.sin(theta);
        // Polar UVs over a real photographed annulus. Contract the sampled
        // region near the lower-right specular reflection in the photograph.
        const glare = Math.max(0, Math.cos(theta + 0.53)) ** 4;
        const px = 135 + t * (265 - 200 * glare);
        return [r * x, r * y, irisDepth, (1172 + px * x) / 2304, (774 - px * y) / 1629];
      }),
    ),
    part('lens', 'Crystalline lens', capped(5, cap(lens.front), cap(lens.back))),
    part(
      'retina',
      'Retina',
      sample(48, (t) => (theta) => [
        retina.horizontal * Math.sin(angle * t) * Math.cos(theta),
        retina.vertical * Math.sin(angle * t) * Math.sin(theta),
        axialLength - retina.axial * (1 - Math.cos(angle * t)),
      ]),
      true,
    ),
  ];
  doc
    .createExtension(Draco)
    .setRequired(true)
    .setEncoderOptions({
      method: Draco.EncoderMethod.EDGEBREAKER,
      encodeSpeed: 3,
      decodeSpeed: 5,
      quantizationBits: { POSITION: 18, TEXCOORD: 14 },
      quantizationVolume: 'mesh',
    });
  const bytes = await io.writeBinary(doc);
  const nodes = (await io.readBinary(bytes)).getRoot().listNodes();
  assert.equal(nodes.length, parts.length);
  for (const [i, node] of nodes.entries()) {
    const p = node.getMesh().listPrimitives()[0];
    assert.equal(node.getName(), parts[i].key);
    assert.equal(p.getIndices().getCount(), parts[i].triangles * 3);
    if (node.getName() === 'eye-iris')
      assert.equal(p.getAttribute('TEXCOORD_0').getCount(), p.getAttribute('POSITION').getCount());
    const pos = p.getAttribute('POSITION'),
      tri = p.getIndices().getArray();
    assert(pos.getArray().every(Number.isFinite));
    const boundaries = new Map();
    for (let k = 0; k < tri.length; k += 3) {
      const face = tri.slice(k, k + 3);
      assert.equal(new Set(face).size, 3);
      for (let e = 0; e < 3; ++e) {
        const a = face[e],
          b = face[(e + 1) % 3];
        assert(a < pos.getCount());
        const key = Math.min(a, b) * 65536 + Math.max(a, b);
        boundaries.set(key, (boundaries.get(key) || 0) + (a > b ? 1 : -1));
      }
    }
    const rims = { 'eye-iris': 2, 'eye-retina': 1 };
    assert.equal([...boundaries.values()].filter(Boolean).length, (rims[node.getName()] || 0) * segments);
  }
  const asset = 'eye/focus-' + String(suffix).padStart(2, '0') + '.glb';
  fs.writeFileSync(path.join(root, 'data', asset), bytes);
  return { asset, parts, bytes: bytes.length, sha256: hash(bytes) };
}

const photo = {
  source: 'ylem-iris',
  author: 'Ylem',
  license: 'Public domain',
  date: '2008-03-21',
  url: 'https://commons.wikimedia.org/wiki/File:030608_Pupil.jpg',
  raw: 'https://upload.wikimedia.org/wikipedia/commons/0/09/030608_Pupil.jpg',
  asset: 'eye/iris.jpg',
  bytes: 633509,
  sha256: '24a1cd2fd0a62c4f9687691807305ba40e1b5fa3a203e3a44de988d0fcd3341d',
  method:
    'Unmodified photograph. Illustrative UV mapping on the iris from a separate person. The inner annulus avoids the bright reflection. Colour and deformation are uncalibrated.',
};
assert(reg.sources.some((r) => r.id === photo.source && r.license_verified));
const local = path.join(cache, '../pupil.jpg');
if (!fs.existsSync(local)) execFileSync('curl', ['-fsSL', '--retry', '3', photo.raw, '-o', local]);
assert.equal(hash(fs.readFileSync(local)), photo.sha256);
assert.equal(fs.statSync(local).size, photo.bytes);
fs.mkdirSync(output, { recursive: true });
fs.copyFileSync(local, path.join(output, 'iris.jpg'));
fs.copyFileSync(path.join(cache, 'LICENSE'), path.join(output, 'LICENSE.md'));
const model = {
  id: 'eye',
  title: 'Eye',
  source,
  revision,
  url,
  license: 'MIT',
  photo,
  subtitle: 'Focusing light · human optical model',
  method:
    'Computed human eye at age 18. The lens changes shape for targets from infinity to 25 cm. Aperture settings and playback timing are illustrative. Optical surfaces only. The iris photo is a separate example.',
  transforms: [
    'Human right eye at zero spherical ametropia. Positive depth from the corneal vertex becomes negative Z in metres about the axial midpoint. X is horizontal and Y is superior.',
    '96 angular samples. Cornea at the iris radius of 5.55 mm and lens at a radius of 5 mm, each with 24 steps per face and a flat display rim connecting the bounds. Rays do not use the rims.',
    'Zero-thickness iris with a fitted ellipse and 12 radial steps. Retinal ellipsoid bounded at 7 mm depth, sampled in 48 steps. No sclera or inferred thickness.',
    'Draco positions at 18 bits and photo coordinates at 14 bits. Normals computed in the viewer. Node names prefixed with eye-.',
  ],
  optics: {
    age,
    wavelengthNm: wavelength,
    media,
    axialLengthMm: axialLength,
    irisDepthMm: irisDepth,
    irisRadiusMm: irisRadius,
    retina,
    corneaMm: crossSection(irisRadius, anterior, posterior),
    method:
      'Horizontal section. Reciprocal target distance in metres from the corneal vertex. Solve lens shape using rays at ±0.25 mm. Trace all 21 gradient steps per half and show sampled paths to the retina. Aperture values are equivalent circular diameters.',
  },
  frames: [],
};
for (let i = 0; i <= 16; ++i) {
  const accommodationD = i / 4;
  const lens = solve(accommodationD);
  const pupilDiameterMm = 6 - 0.25 * accommodationD;
  const apertureAt = aperture(pupilDiameterMm / 2);
  const rays = Object.fromEntries(
    [
      ['track', accommodationD],
      ['far', 0],
      ['near', 4],
    ].map(([name, demand]) => [name, bundle(lens, demand, apertureAt(0))]),
  );
  assert(Math.abs(rays.track.focusMm - axialLength) <= 0.00001);
  assert(lens.front(0) > irisDepth && lens.front(5) < lensCentre && lens.back(5) > lensCentre);
  model.frames.push({
    phase: (100 * i) / 16,
    accommodationD,
    navarroD: round(lens.d),
    targetMm: accommodationD ? round(1000 / accommodationD) : null,
    lensThicknessMm: round(lens.thickness),
    pupilDiameterMm,
    pupilRadiusHorizontalMm: round(apertureAt(0)),
    lensMm: crossSection(5, lens.front, lens.back),
    rays,
    ...(await encode(lens, apertureAt, i)),
  });
}
const sources = Object.fromEntries(
  reg.sources.filter((s) => [source, photo.source].includes(s.id)).map((s) => [s.id, s]),
);
const catalog = { sources, inputs, models: [model] };
fs.writeFileSync(path.join(root, 'data/catalog/eye.json'), JSON.stringify(catalog) + '\n');
console.log(
  'Verified',
  model.frames.length,
  'schematic eye states and',
  model.frames.length * 3,
  'ray bundles',
);
