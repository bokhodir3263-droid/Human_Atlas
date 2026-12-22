# Breathing lungs

Each GLB holds two separate lung surfaces from a single state of [4DMRI moving lung meshes v1.0.0](https://doi.org/10.5281/zenodo.5016294), Duetschler et al. (2021), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The atlas converts VTK coordinates to metres, rotates the axes and omits unconnected grid points. These are MRI-derived motion estimates from one person.

Rebuild with `node pipeline/build-respiration.mjs` after installing the pipeline dependencies. See the [catalog](../catalog/respiration.json) for file hashes, [methods and limits](../../research/respiration.md) and the [study](https://doi.org/10.1002/mp.15591).
