# Torso CT with 109 selectable regions

The surfaces, section contours and grayscale samples show the same person in one static clinical scan. This lets a viewer check a boundary against the underlying CT. The intensity pattern represents X-ray attenuation. It cannot show natural tissue color, motion or microscopic structure.

## Source and scope

Jakob Wasserthal, University Hospital Basel, [TotalSegmentator v2.0.1](https://doi.org/10.5281/zenodo.10047292), 27 October 2023, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). We used the published CT and 117 binary masks for case `s1111`. No segmentation model was run. The [catalog](../data/catalog/ct-atlas.json) records original filenames, checksums, grid, units, display transforms, derived file sizes and hashes. Part keys are local. The seven navigation groups and readable labels are display choices. Each part retains the upstream class name in `labels`.

[Wasserthal et al., Radiology Artificial Intelligence, 2023](https://doi.org/10.1148/ryai.230024) describe a retrospective study, model-assisted segmentation with physician supervision, and resampling to 1.5 mm isotropic spacing. The [full study](https://pmc.ncbi.nlm.nih.gov/articles/PMC10546353/) reports that the Ethics Committee Northwest and Central Switzerland approved a waiver under EKNZ BASEC Req-2022–00495. These documents do **not** establish individual consent for public release. This derivative contains a torso without the head or face. No demographic table, patient identifiers, source headers or original image files are included. The case key allows verification against the published archive.

The paper covers the earlier 104-label dataset. The build checks that this CT matches the [earlier release](https://doi.org/10.5281/zenodo.6802614) in all 22,358,259 stored values and its affine. The v2.0.1 archive supplies every bundled mask. The study does not certify each later mask. In a comparison with v2.0.0, the CT values matched and 12 masks differed, including the aorta, thyroid and several vessels. Keep the version pinned. The [authors’ v2 notes](https://github.com/wasserth/TotalSegmentator/blob/master/resources/improvements_in_v2.md) discuss remaining label errors, including rib ends and bowel boundaries.

## What is represented

- All 109 nonempty source masks are retained independently, including disconnected components. They cover organs from the thorax through the pelvis, vessels, muscles, spinal cord, vertebrae, ribs and parts of the limbs. The heart is a single primary mask, with a separate left atrial appendage label. The scan cannot show the heart beating.
- The brain, skull, C1–C4 vertebrae and left and right kidney cyst masks have no labelled voxels. Their source checksums remain under `emptyLabels`. An empty mask cannot establish clinical absence.
- Twenty masks touch at least one boundary of the CT, recorded in `edgeFaces`. C5 consists of one voxel at the superior limit. The viewer can locate that label but its shape is unavailable. A mask away from an edge can still contain errors.
- The 4,487,345 samples include 3,906 grid locations shared by multiple masks. No overlap is assigned to a preferred structure. Adding displayed volumes can double-count tissue. Volumes in mL are labelled voxel counts multiplied by 1.5³/1000. The NIfTI headers omit units. The scale follows the published spacing and matching affine. These are estimates for this scan only.
- Sections preserve every labelled voxel, including those outside the background crop. The separate grayscale context covers slices 0–405 inclusive, from the lower scan boundary through the lung apices. The 13 more superior slices 406–418 have masked samples only. No spatial downsampling is used.

## Coordinates and grayscale

The source CT and all masks have identical RAS+ affines and shape 231 × 231 × 419. Native NIfTI indices `(i,j,k)` become atlas indices `(s,r,c) = (k,j,230-i)`. Their voxel centers in millimeters are `(x,y,z) = 1.5 × (c-115, s-209, r-115)`, with positive axes toward anatomical left, superior and anterior. The GLB positions are in meters. From the front, anatomical left appears on the viewer’s right.

For stored CT value `v`, the display code is `clamp(round((v+1000) × 255 / 2000), 0, 255)` using nearest-even rounding. Values outside this interval saturate. These 8-bit samples are for display only. The original intensities cannot be recovered from them. The uncompressed background is a contiguous array of unsigned bytes ordered by slice, row and column, with the column changing fastest.

The sparse volume uses the [respiratory CT layout](breath-images.md). Gunzip `sections.gz` once. Read one block per entry in `sections.parts` in catalog order.

1. Read `runs` little-endian unsigned 32-bit deltas. Accumulate from zero at the start of each part to get run starts in the full grid, using flat index `(s × 231 + r) × 231 + c`.
2. Read `runs` little-endian unsigned 16-bit lengths. Each run stays on a single row and extends toward increasing column.
3. Read `voxels` grayscale bytes in run order. A value of zero is still a labelled voxel. The block, samples and corresponding GLB have separate `sha256`, `ctSha256` and `geometrySha256` digests.

For each mask, marching cubes at 0.5 extracts the boundary with one layer of empty padding. Closures at a scan edge are artificial display boundaries. The build does not smooth, simplify or fill disconnected components. Each vertex samples the nearest labelled grid corner. Ties use the first corner in slice, row, column order. The grayscale display code is converted from sRGB to linear RGB and stored in the three normalized 16-bit `COLOR_0` components. Surface lighting can change the rendered brightness. Use the slices to inspect the original display samples.

The 109 GLBs use Draco with 18-bit position quantization per mesh. If EdgeBreaker would split vertices the encoder switches to sequential mode. The build decodes each output, checks each coordinate against the input to within 0.003 mm per axis, checks every sampled color, and compares all 2,842,148 oriented triangles. The tolerance measures compression only. The scan pitch is 1.5 mm.

## Rebuild and verify

The full rebuild needs curl, Python and the Node dependencies in [pipeline](../pipeline/package.json). The tested Python environment used 3.14.6 with NumPy 2.5.5, SciPy 1.18.1, NiBabel 5.5.0 and scikit-image 0.26.0. From the repository root, in a virtual environment, run

```sh
python3 -m pip install numpy==2.5.5 scipy==1.18.1 nibabel==5.5.0 scikit-image==0.26.0
npm ci --prefix pipeline
python3 pipeline/build-ct-atlas.py
node tests/check-ct-atlas.mjs
```

The [Python stage](../pipeline/build-ct-atlas.py) caches two pinned inclusive ZIP byte ranges under `pipeline/.cache/ct-atlas/`. It checks range length, SHA-256, ZIP CRC, grid identity and mask values. The first range 17,494,768,478–17,521,462,155 holds the v2.0.1 case. The second 20,100,612,962–20,131,687,155 holds only the corresponding v1 CT for verification. The [Node stage](../pipeline/build-ct-atlas.mjs) packs the GLBs and writes the catalog. The binary assets total 25,679,123 bytes. Rebuilding from cached inputs reproduced all 112 catalog and asset hashes in the tested environment.

The [offline test](../tests/check-ct-atlas.mjs) uses the browser’s bundled decoder and requires no originals. It verifies the tree and part routes, file digests, sparse masks, volumes, boundary flags, left/right orientation, all 1,420,628 vertex samples and the 4,424,858 masked samples within the dense context. Agreement verifies the transformation. Scientific validation of the source labels remains a separate question.
