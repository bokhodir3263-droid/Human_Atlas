// Opening views for presentation only. The files do not state how their axes lie in the body.
// Shared by the scan view and the local agent index.
export const scanOpening = {
  brain: { axis: 'y', cut: 50, yaw: 14, pitch: 8 },
  heart: { axis: 'y', cut: 50, yaw: 16, pitch: 10 },
  lung: {
    axis: 'x',
    cut: 50,
    yaw: 74,
    pitch: 10,
    slices: true, // The air-filled tissue reads better as slices, so those open first
    all: true,
    note: 'The bright ring around the lung is not lung tissue. It is most likely the jar that held the organ during the scan.',
  },
  liver: { axis: 'y', cut: 50, yaw: 16, pitch: 10 },
  spleen: { axis: 'y', cut: 50, yaw: 16, pitch: 10 },
  testis: { axis: 'z', cut: 50, yaw: 0, pitch: 68 },
  uterus: { axis: 'y', cut: 50, yaw: 14, pitch: 8 },
  placenta: { axis: 'y', cut: 50, yaw: 14, pitch: 10 },
  eye: { axis: 'x', cut: 50, yaw: 76, pitch: 10 },
};

// The scan to offer next to a model of the same organ. The donors differ.
const scanOf = {
  brain: 'brain-ladaf-2021-17',
  heart: 'heart-s-20-28',
  lung: 'lung-ladaf-2020-27',
  liver: 'liver-ladaf-2020-27',
  spleen: 'spleen-ladaf-2022-16',
  testis: 'testis-ladaf-2021-17',
  uterus: 'uterus-aumc-005',
  placenta: 'placenta-mr-1',
  eye: 'eye-ladaf-2024-39',
};
export function scanFor(title) {
  const name = title.toLowerCase().replace(/ and pericardium$| mri$|^(left|right) /g, '');
  const organ = { lungs: 'lung', testes: 'testis', eyes: 'eye' }[name] || name;
  return Object.hasOwn(scanOf, organ) ? scanOf[organ] : null;
}
