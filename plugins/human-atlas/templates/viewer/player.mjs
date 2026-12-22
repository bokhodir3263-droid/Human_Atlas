// What the viewer shows at each step. No graphics here, so it can be tested alone.

// One scene for each still model, each movement and each set of phases in an export.
export function listScenes(manifest) {
  const scenes = new Map();
  for (const f of manifest.files) {
    if (!f.file.endsWith('.glb')) continue;
    const key = f.phase === undefined ? f.file : f.file.replace(/-\d\d\.glb$/, '.glb');
    if (!scenes.has(key)) scenes.set(key, []);
    scenes.get(key).push(f);
  }
  return [...scenes].map(([key, files]) => {
    const [first] = files,
      name = key.slice(0, -4).replaceAll('-', ' ');
    return {
      title: first.animation?.name || (first.parts?.length === 1 ? first.parts[0].name : name[0].toUpperCase() + name.slice(1)),
      kind: first.animation ? 'movement' : files.length > 1 ? 'phases' : 'still',
      steps: first.animation ? first.animation.samples : files.length,
      files,
      id: first.id,
      note: first.note || '',
      source: manifest.sources[first.source],
    };
  });
}
export function stepText(scene, step) {
  if (scene.kind === 'movement') return ((step / (scene.steps - 1)) * scene.files[0].animation.seconds).toFixed(2) + ' s, frame ' + step;
  return scene.kind === 'phases' ? 'Phase ' + scene.files[step].phase : '';
}
// The value of the same frame. Nothing is filled in between two samples.
export function valueText(series, step) {
  const v = series.values[step];
  if (v === null || v === undefined) return 'No value here';
  const size = Math.abs(v);
  return (size >= 100 ? v.toFixed(0) : size >= 1 ? v.toFixed(1) : v.toPrecision(2)) + (series.unit === '°' ? '°' : series.unit ? ' ' + series.unit : '');
}
// Points of a small line chart, 100 wide and 40 high. A gap in the record ends the line.
export function chartPoints(values) {
  const known = values.filter((v) => v !== null),
    low = Math.min(...known),
    range = Math.max(...known) - low || 1;
  return values.flatMap((v, i) => (v === null ? [] : [((i / Math.max(1, values.length - 1)) * 100).toFixed(2) + ',' + (38 - ((v - low) / range) * 36).toFixed(2)])).join(' ');
}
