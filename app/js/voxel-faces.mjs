// Axis-aligned voxel boundary, with no smoothing or interpolation.
// Merge adjacent coplanar faces in each row. Positions are relative to one
// corner of the volume. Physical pitch is applied in all three dimensions.
export function voxelFaces(mask, size, pitch) {
  const [x, y, z] = size;
  if (mask.length !== x * y * z) throw Error('Different mask grid');
  const strides = [1, x, x * y];
  let vertices = new Float32Array(18 * 4096),
    at = 0,
    faces = 0;
  for (let a = 0; a < 3; a++) {
    const u = (a + 1) % 3,
      v = (a + 2) % 3;
    const du = strides[u],
      da = strides[a],
      dv = strides[v],
      width = size[u];
    for (let k = 0; k <= size[a]; k++) {
      for (let j = 0; j < size[v]; j++) {
        let index = k * da + j * dv,
          start = 0,
          sign = 0;
        for (let i = 0; i <= width; i++, index += du) {
          const side = i === width ? 0 : (k === 0 ? 0 : mask[index - da]) - (k === size[a] ? 0 : mask[index]);
          if (side === sign) continue;
          if (sign) {
            if (at + 18 > vertices.length) {
              const grown = new Float32Array(vertices.length * 2);
              grown.set(vertices);
              vertices = grown;
            }
            faces += i - start;
            // u cross v points along +a. Reverse the order on negative faces.
            const lo = sign > 0 ? start : i,
              hi = sign > 0 ? i : start;
            for (const corner of [0, 1, 2, 0, 2, 3]) {
              vertices[at + a] = k * pitch[a];
              vertices[at + u] = (corner === 1 || corner === 2 ? hi : lo) * pitch[u];
              vertices[at + v] = (j + (corner >= 2 ? 1 : 0)) * pitch[v];
              at += 3;
            }
          }
          start = i;
          sign = side;
        }
      }
    }
  }
  return { positions: vertices.slice(0, at), faces };
}
