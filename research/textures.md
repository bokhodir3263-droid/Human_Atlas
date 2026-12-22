# Where the specimen colours come from

The [heart and pericardium](../app/#/organ/sio-heart-and-pericardium?axis=z&cut=50&sections=1), [lungs](../app/#/organ/sio-lungs?axis=z&cut=50&sections=1), [kidney](../app/#/organ/sio-left-kidney?axis=y&cut=50&sections=1) and the other VOXEL-MAN models show samples from one frozen male donor. The atlas retains **27,141,327 labelled RGB voxels** across 169 models. A colour on a cut face has a different interpretation from one on the lit exterior.

## What was recorded

The [VOXEL-MAN project](https://www.virtual-body.org/segmented-internal-organs/) publishes registered stacks of 24-bit cryosection colour, 16-bit segmentation labels and grayscale CT. The [authors describe](https://www.virtual-body.org/segmented-internal-organs/faq/) how they reduced and registered the original photographs to the frozen CT grid. Each 1 mm voxel consequently has a colour and a label at the same location. These files include the RGB bytes for the atlas labels. The separate frozen CT derivative stores the corresponding 8-bit samples from the same labeled locations.

| Display | Interpretation |
| --- | --- |
| Specimen colour on a surface | The nearest labelled corner of the source grid cell at each mesh vertex supplies its RGB. The renderer assumes sRGB, interpolates colours over each triangle and applies lighting. This approximates the boundary appearance. |
| Specimen colour on a cut | The nearest grid plane supplies the recorded RGB values within visible labels. The face uses an unlit texture. The axial plane follows the source stack, while coronal and sagittal views reformat it. |
| Identification colours | The same masks and shapes use a display palette for distinguishing adjacent parts. |
| Transparent areas | The cut crosses no currently visible label at those locations. Hidden, unclassified and omitted structures can all produce gaps. An empty region alone does not establish an anatomical cavity. |

The spacing limits detail. A cut between voxel centres selects the nearest sample, up to half a grid step away along that axis. Registration uncertainty, partial-volume effects, the original preparation and image acquisition also affect appearance. The spacing does not measure segmentation accuracy. These colours describe the photographed frozen sections. They cannot establish colour, perfusion or pathology in a living organ. The moving Duke heart, breathing study and other donors remain separate.

## Flat blue areas

Seven models hold a flat blue, close to RGB 31, 84, 149, over a noticeable share of their labelled voxels: trachea 74%, caecum 70%, colon 52%, aorta 27%, stomach 17%, small intestine 6% and bronchi 4%. A voxel counts as blue when its blue value exceeds 40 and is at least 12 levels above its red value. The blue belongs to the published stack and to the published labels. The atlas neither adds nor removes it. It fills hollow organs evenly and does not look like tissue, so a medium used to prepare the body is the likely explanation. The sources opened for this atlas do not say so, and the point stays [open](further-research.md). The viewer names these areas when a cut shows them.

## Coordinates and reproduction

[The builder](../pipeline/build-textures.py) verifies the [pinned archive](https://zenodo.org/records/15882019/files/VOXEL-MAN_segmented-internal-organs.zip) and reads matched numbered TIFFs 1256–2029. It uses the 317 numeric labels from the 191 named components already recorded in [specimens.json](../data/catalog/specimens.json). Each component keeps its complete union of labelled voxels. The unclassified and marker rows are omitted as in the mesh pipeline. No mesh positions change.

The source array is ordered by stack index, row and column, with shape 774 × 330 × 573. A stack index of 0 means file 1256. The matching display coordinates in millimetres are X = column − 286, Y = 387 − stack index and Z = row − 165. X increases toward anatomical left, Y superiorly and Z anteriorly. The [viewer](../app/js/specimen-textures.js) uses the same transform for vertex samples, picks, the 3D cut and linked panels. It omits linked planes when parts move apart.

[The manifest](../data/catalog/textures.json) records the source, archive hash, matched geometry hash, label sets, sample counts, bounds and output digests. Each compressed file concatenates its components in manifest order. For each component the first array contains little-endian 32-bit deltas of linear run starts, followed by 16-bit little-endian run lengths along the column axis. Three byte planes hold consecutive differences of G, R−G and B−G modulo 256, each beginning from zero. Reversing these differences restores every retained RGB triplet. The compressed files together are 51,759,869 bytes. The browser requests only the current model's volume.

Use the [specimen Python environment](../pipeline/README.md#independent-organ-models) and run from the repository root.

```sh
pipeline/.cache/sio/env/bin/python pipeline/build-textures.py
node tests/check-textures.mjs
```

The offline test verifies every compressed file, run, component count and reconstructed RGB stream against the hash calculated on the source pixels. It also checks that no retained labels overlap. For an optional browser check, install the test dependencies and serve the repository at `http://127.0.0.1:8000/`, then run `node tests/check-textures.mjs --browser`. This checks colour switching, isolation, separation, cut picking, the [moving heart](cardiac-sections.md) and the orientation of three independently calculated reference sections. The SIO reference uses all six heart/pericardium labels, with zero-based half-open stack, row and column ranges [80,249), [117,248), [237,384). For each axis the middle index is the lower bound plus half the length rounded down. The test compares the complete RGBA arrays, with zero bytes outside the masks.

## Attribution

Karl Heinz Höhne, Bernhard Pflesser, Andreas Pommert, Martin Riemer, Thomas Schiemann, Rainer Schubert, Udo Schumacher and Ulf Tiede. [Segmented Internal Organs of the Visible Human Male, v1](https://doi.org/10.5281/zenodo.15882019). VOXEL-MAN, Zenodo, 2025. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The atlas extracts labelled RGB, compresses it losslessly and uses it for reformatted sections and sampled surface colours.

## Matched frozen CT

The same [source description](https://www.virtual-body.org/segmented-internal-organs/) specifies geometrically aligned 8-bit frozen CT, 24-bit photographs and 16-bit labels. The builder checks 774 additional 573 × 330 grayscale images at `CT/frozenCT1256.tif` through `CT/frozenCT2029.tif`. The 169 supplemental gzip files each contain one original grayscale byte per retained RGB triplet, in exactly the same row and label order. They total 17,861,180 bytes and load only when requested. Each part has an independent hash of the masked source CT bytes.

**Frozen CT** switches the cut face and orthogonal panels while keeping the outer photographic surface. The CT panel uses the published byte as all three grayscale channels. There is no conversion to HU, simulated X-ray or diagnostic window preset. **Specimen color** restores the photographic view. Turning colour off switches to part colours. A contour may cross no retained labels even when anatomy is nearby. The MPR controls work in each study's own physical axes.

The optional [study browser test](../tests/check-studies.mjs) checks that CT is fetched on demand, the visible masks and indices survive the transition, and the three original colour views return after a reload and switch. It tests pixel aspect at unequal source spacings in the moving heart through the separate [cardiac section pipeline](cardiac-sections.md).
