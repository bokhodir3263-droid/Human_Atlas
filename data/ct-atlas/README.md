# Torso CT

This folder contains 109 separate surfaces, all corresponding grayscale voxels in `sections.gz`, and a background crop in `context.gz`. All originate from a single clinical scan. Twenty masks meet the scan boundary. The C5 label consists of just one voxel.

Adapted from Jakob Wasserthal, University Hospital Basel, [TotalSegmentator v2.0.1](https://doi.org/10.5281/zenodo.10047292), case `s1111`, 2023, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The atlas converted masks to meshes, reoriented the data, windowed the scan to grayscale and cropped the background.

Run `python3 pipeline/build-ct-atlas.py` from the repository root. See the [catalog](../catalog/ct-atlas.json) for file checksums and the [research note](../../research/ct-atlas.md) for setup, validation, coordinates and limits.
