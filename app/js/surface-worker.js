import { voxelFaces } from './voxel-faces.mjs';
self.onmessage = ({ data }) => {
  const result = voxelFaces(data.mask, data.size, data.pitch);
  self.postMessage(result, [result.positions.buffer]);
};
