# A moving left atrial cavity with same-phase MRI

[Open the cine MRI](../app/#/organ/cine-heart?sections=1&play=1). This is volunteer HLTH01 from the Aladdin release. Each of the 20 views pairs the MRI signal with the expert reference contour from that same volunteer and cardiac phase. The [dataset](https://doi.org/10.5281/zenodo.13645121) and [published methods, page 2059](https://spiral.imperial.ac.uk/server/api/core/bitstreams/cbebb70d-5118-4f17-8d79-b370de7ac351/content#page=4) describe the acquisition and annotations.

## How to read the images

- **The image** shows normalized MR signal captured with an ECG-gated 3D balanced steady-state free precession sequence at 1.5 T. The source provides a crop centred around the left atrium. Surrounding structures can be visible in the images without having named contours.
- **The outline** traces a reference segmentation of the left atrial cavity. Two experts segmented the study cases across the cardiac cycle. Their definition excludes the pulmonary veins and the left atrial appendage. The resulting boundary can end abruptly at those exclusions.
- **The 3D appearance** uses grayscale MR samples from the labelled side of the contour. Lighting and interpolation between vertices affect appearance. These samples cannot establish optical surface colour, microscopic texture, tissue composition, muscle thickness, pressure or flow.
- **The volume** comes from the number of label-1 voxels multiplied by the physical voxel volume. For this case the labelled region spans 44.175 to 96.970 mL over the 20 phases. These are reproducible calculations on a particular segmentation. Their numerical precision is independent of clinical accuracy. A single example cannot define a normal range.
- **The timing** follows the 20 gated phases in source order. Phase 0 corresponds to the ECG R peak. The 5% R–R steps label positions in this reconstructed cycle. The protocol used a 25-second breath hold and 55% view sharing, so consecutive reconstructions share measurements. The 110 ms display interval is illustrative. No in-between shape or measured heart rate is implied.

The [Duke heart](cardiac-sections.md) is a separate CT-derived label series. The [VOXEL-MAN specimen](textures.md) is a separate frozen donor. Neither supplies intensities or motion to this case.

## Which records are included

The [reference project](https://github.com/cgalaz01/aladdin_cmr_la/tree/f3fb737c6bb116cb19c128be1952616f8df159e7#data) distinguishes the reference maps in `data/train` from the predicted maps in `data_nn/train`. The three manually drawn phases used for training the paper's segmentation network are a subset of its complete reference annotations. This package uses all 20 reference maps and no network outputs. Following [the authors' loader, line 212](https://github.com/cgalaz01/aladdin_cmr_la/blob/f3fb737c6bb116cb19c128be1952616f8df159e7/src/loader/data_generator.py#L212), only value 1 is the left atrial region here. At phase 0, values 2 and 3 occur at 4,035 and 4,328 voxels respectively. They are excluded from the cavity and have no assigned meaning in this package.

[The manifest](../data/catalog/cine-heart.json) records every image, segmentation, geometry and volume file with its checksum. [The pipeline](../pipeline/build-cine-heart.py) reads only bytes 0 through 3,720,662 inclusive of the [published archive](https://zenodo.org/records/13645121/files/aladdin_cmr_la_data.zip). This prefix contains the complete records for HLTH01 only. It verifies the pinned prefix SHA-256 and every member CRC before reading NIfTI arrays. The full archive MD5 is the publisher's identifier. Reproduction does not require fetching the entire archive.

## Grid and signal

The supplied image and segmentation arrays agree in dimensions, millimetre units, qform and sform across phases. Each supplied crop contains 96 × 96 × 36 voxels with approximately 1.72 × 1.72 × 2 mm spacing. The builder keeps every image voxel. It changes storage order to slice, row, column as k, 95 − j, i and centres the displayed crop between its outermost voxel centres. No image resampling or additional registration is applied.

| Display direction | Source index | Centre position in mm, rounded |
| --- | --- | --- |
| +X, left | i | (i − 47.5) × 1.72 |
| +Y, superior | k | (k − 17.5) × 2 |
| +Z, anterior | 95 − j | (47.5 − j) × 1.72 |

These directions follow the affine in the released NIfTI files. Independent verification against scanner-localizer images is unavailable. The paper describes normalization, cropping and a translation step in the analysis workflow. The atlas preserves the coordinates supplied in this release. No correspondence with another scan or absolute whole-body displacement is inferred.

There are only 252 distinct normalized 64-bit floating point intensities across all 6,635,520 samples. Each gzip image contains a single byte per voxel indexing `imageValues`. This restores the supplied intensity exactly. For display, `imageGray` maps each index to a byte using one linear window for the entire cycle. The black point is zero and the white point is the 99.5th percentile of all supplied voxels. Values above white appear white. The original image indices remain available.

For each phase, marching cubes extracts the 0.5 boundary of the binary label. The pipeline checks that each region forms one connected component wholly inside the crop. It leaves the resulting vertices at their physical positions and stores coordinates in metres. The nearest same-label source corner supplies a vertex's grayscale, decoded from the display code to linear RGB for glTF. The section file contains little-endian unsigned 32-bit deltas of linear run starts, little-endian unsigned 16-bit lengths and the display gray bytes in voxel order. Each run stays within one row. A cut uses the nearest sampled plane. The 2D context panels retain the surrounding MRI and mark the inside edge of the label.

## Reproduction and checks

Use the [specimen Python environment](../pipeline/README.md#independent-organ-models) from the repository root.

```sh
pipeline/.cache/sio/env/bin/python pipeline/build-cine-heart.py
node tests/check-cine-heart.mjs
```

The offline test restores the full original order of every image and binary mask and compares those bytes with independent input digests. It verifies all vertex colours against labelled MRI samples, checks the closed and outward-facing meshes and recomputes volumes. With test dependencies installed, Chrome available and the repository served at `http://127.0.0.1:8000/`, run `node tests/check-cine-heart.mjs --browser` to check all 60 projected context images, contour locations, physical aspect ratios and the palette toggle.

## Attribution

Christoforos Galazis, Samuel Shepperd, Emma Brouwer, Sandro Queirós, Ebraham Alskaf, Mustafa Anjari, Amedeo Chiribiri, Jack Lee, Anil Bharath and Marta Varela. [Aladdin. High-Resolution Maps of Left Atrial Displacements and Strains Estimated with 3D Cine MRI](https://doi.org/10.5281/zenodo.13645121). Zenodo, 3 September 2024. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The atlas extracts one case, reorders arrays, encodes MRI samples losslessly, selects the reference cavity label, derives surfaces, computes volumes and applies a common display window.

Galazis et al. [High-Resolution Maps of Left Atrial Displacements and Strains Estimated With 3D Cine MRI Using Online Learning Neural Networks](https://doi.org/10.1109/TMI.2025.3526364). *IEEE Transactions on Medical Imaging*, 2025. [PubMed record](https://pubmed.ncbi.nlm.nih.gov/40030862/).
