// What a heart does at rest and during exercise, from the filled and the emptied left ventricle and the pulse.
export const measures = [
  { id: 'rate', title: 'Heartbeats', unit: 'a minute', scale: [40, 130], digits: 0 },
  { id: 'stroke', title: 'Blood with each beat', unit: 'ml', scale: [40, 150], digits: 0 },
  { id: 'share', title: 'Share pumped out', unit: '%', scale: [40, 80], digits: 0 },
  { id: 'output', title: 'Blood each minute', unit: 'litres', scale: [2, 16], digits: 1 },
];
export const average = (list) => list.reduce((a, b) => a + b, 0) / list.length;
export function effortOf(person) {
  const at = (level) => {
    const [full, empty] = person.effort[level].lv,
      { rate } = person.levels.find((l) => l.level === level);
    return { rate, stroke: full - empty, share: (100 * (full - empty)) / full, output: (rate * (full - empty)) / 1000 };
  };
  return { rest: at('rest'), exercise: at('exercise') };
}
