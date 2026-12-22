# What the moving heart sections show

The [gated heart](../app/#/organ/beat?axis=z&cut=50&sections=1) displays one PROMISE case, pm0027, at ten positions in the R–R interval. The colours identify **segmented regions**. The original CT intensity data are absent from [the MONAI Physio release](https://github.com/Project-MONAI/monai-physio/blob/e9ac83f1edbec787b2f6f242f2feade7cbc45e33/data/Duke-Heart-4DLabelmaps/README.md). A cut through a chamber therefore shows a filled chamber label. That colour cannot be interpreted as wall thickness, tissue type, flow or Hounsfield units.

The provider generated these labels with Simpleware ASCardio. The atlas reads the published CC BY arrays with open-source tools and requires no proprietary software to rebuild the viewer. Reproducing the original segmentation from patient scans would require inputs and tools outside this release.

## Included regions

[The provider's label mapping](https://github.com/Project-MONAI/monai-physio/blob/e9ac83f1edbec787b2f6f242f2feade7cbc45e33/src/monai_physio/segment_heart_simpleware.py) assigns 1 to the left ventricle, 2 to the right ventricle, 3 to the left atrium, 4 to the right atrium and 5 to myocardium. The atlas retains all five across all phases. It omits the constructed exterior label 6, vessel labels and background. Some labelled structures reach the acquired grid edge, as indicated by `touchesEdge` in [the geometry catalog](../data/catalog/specimens.json). These boundaries may be truncated. No unlabelled wall, valve, vessel, skin or donor colour is added.

Each section uses the original label grid even during playback. The lighter playback surface samples every second voxel per axis. Its outline may disagree with full-grid cut edges. The full-grid surface is available for paused inspection. All surfaces also have small marching-cubes and mesh quantization differences from the discrete voxel masks. Playback advances between supplied phases without synthesizing intermediate anatomy. Its timing is illustrative.

## From NIfTI to the screen

[The builder](../pipeline/build-cardiac-sections.py) checks the pinned [release archive](https://github.com/Project-MONAI/monai-physio/releases/download/2026.07.1/Duke-Heart-4DLabelmaps.zip), the ten individual NIfTI hashes, millimetre units, original affine and agreement with both surface resolutions. Each grid has 512 × 512 × 392 samples in NIfTI i, j, k order. The display uses the first grid's centre for every phase. Its X, Y and Z axes increase toward anatomical left, superior and anterior respectively. The relationship below is rounded for readability. [The manifest](../data/catalog/cardiac-sections.json) contains the exact display transform.

| Axis | Native index | Display location in millimetres | Panel right and up |
| --- | --- | --- | --- |
| X, sagittal | i | (i − 256) × 0.43 | −Z, +Y |
| Y, axial | k | (k − 196) × 0.301025390625 | +X, −Z |
| Z, coronal | j | (j − 256) × 0.43 | +X, +Y |

The original source indices are zero based. A cut selects the nearest grid plane. The [linked panel renderer](../app/js/cardiac-sections.js) uses physical aspect ratios and bounds computed over all ten phases for the currently visible labels. This keeps scale and centre stable through motion. A separated model has no shared anatomical cut plane, so its linked views are suppressed.

The atlas stores each phase as ordered runs along i, sorted by k, j and i. For each label the little-endian unsigned 32-bit values encode deltas of linear run starts, followed by little-endian unsigned 16-bit lengths. This preserves 106,805,556 retained voxels over all ten grids in 2,276,317 compressed bytes. The browser decodes only loaded phases and visible study components into row indices. It can pick an opaque section pixel as its corresponding organ part.

## Verification

Use the [specimen Python environment](../pipeline/README.md#independent-organ-models) and run from the repository root.

```sh
pipeline/.cache/sio/env/bin/python pipeline/build-cardiac-sections.py
node tests/check-cardiac-sections.mjs
```

The test reconstructs all 102,760,448 samples per phase, with excluded labels set to zero, and compares each full grid with the SHA-256 digest computed from the source array. It checks that retained voxels belong to exactly one label, and that the phase and geometry pins match both GLBs. [The optional browser test](textures.md#coordinates-and-reproduction) also checks section picks across all playback phases and both surface resolutions. Its three orientation checks use original label IDs from phase 0 within the all-phase half-open k, j, i ranges [15,392), [146,444), [46,362). The central indices are k = 203, j = 295 and i = 204.

## Attribution

Dr. W. Paul Segars, Center for Virtual Imaging Trials, Duke University. [Duke Heart 4D Labelmaps via MONAI Physio](https://github.com/Project-MONAI/monai-physio/blob/e9ac83f1edbec787b2f6f242f2feade7cbc45e33/data/Duke-Heart-4DLabelmaps/README.md), release 2026.07.1, CC BY as stated by the provider. The atlas subsets five labels from one case, packs them and renders orthogonal sections.

Malin EJ, Ceritoglu C, Abadi E, Ratnanather JT, Samei E, Segars WP. [Library of realistic 4D digital beating heart models based on patient CT data](https://pmc.ncbi.nlm.nih.gov/articles/PMC12409789/). *Medical Physics* 52(7), e17945, 2025. [DOI 10.1002/mp.17945](https://doi.org/10.1002/mp.17945).
