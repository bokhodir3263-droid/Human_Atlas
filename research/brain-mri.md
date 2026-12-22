# Exploring brain regions in one T1-weighted MRI

This study pairs each 3D surface with grayscale samples from the same person’s MRI. For example, choose the left hippocampus and inspect its boundary in the coronal sections. Switch to the right hippocampus to check how the same label appears on the opposite side. Anterior views place the person’s left on screen right.

The MRI supplies the intensity pattern. **FreeSurfer assigned the anatomical labels automatically.** The surfaces trace that segmentation, including uncertainties at borders. A name on the map cannot establish a function, diagnosis or the precise extent of a structure in a different person.

## Source and rights

Sebastien Tourbier and Patric Hagmann, Department of Radiology, Lausanne University Hospital (CHUV), Switzerland. [Sample Multi-Modal BIDS dataset, version 2.1](https://doi.org/10.5281/zenodo.5790821), 18 December 2021, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [record](https://zenodo.org/records/5790821) describes the 3T Siemens Prisma MPRAGE acquisition and the accompanying FreeSurfer derivatives. Its license covers the dataset. It does not describe participant-specific consent.

Our input is the released [FreeSurfer archive](https://zenodo.org/records/5790821/files/freesurfer.tar.gz) for `sub-01_ses-01`. The authors also describe a separate downsampled 2 mm scan in their BIDS example. Every voxel here comes from the **1 mm processed FreeSurfer grid**. The atlas contains no raw acquisition, facial surface, skull, demographic record, identifying header or FreeSurfer software. Grayscale is set to zero everywhere outside the 193 explicitly selected intracranial labels.

The [catalog](../data/catalog/brain-mri.json) contains the source record, archive and member hashes, original affine, label codes, navigation groups and every derived file hash. Only five archive entries supply this study.

| Member below `freesurfer/sub-01_ses-01/` | Role |
| --- | --- |
| `mri/brain.mgz` | Skull-stripped, intensity-normalized MRI |
| `mri/aparc.a2009s+aseg.mgz` | Voxel labels in the same grid |
| `label/aparc.annot.a2009s.ctab` | Destrieux short names and indices |
| `stats/aseg.stats` | Other label names and the 1 mm³ voxel-volume check |
| `scripts/build-stamp.txt` | FreeSurfer 6.0.1 build f53a55a |

The FreeSurfer [processing guide](https://surfer.nmr.mgh.harvard.edu/fswiki/recon-all) explains the intensity correction that produces `brain.mgz`. The 8-bit values inside the selected labels range from 12 to 144. They are normalized MRI intensities in arbitrary units. They cannot be interpreted as physical tissue colors or CT attenuation.

## How to read the 193 labels

| Navigation group | Count | Scope |
| --- | ---: | --- |
| Left cortex | 74 | Destrieux parcels |
| Right cortex | 74 | Destrieux parcels |
| Deep structures | 17 | Includes hippocampi, amygdalae, thalami and the optic chiasm |
| White matter | 7 | Two cerebral white matter labels and five corpus callosum subdivisions |
| Cerebellum and brainstem | 5 | Cerebellar cortex, cerebellar white matter and brainstem |
| Ventricles and fluid | 9 | Ventricular spaces, choroid plexus and a separate cerebrospinal fluid label |
| Other labels | 7 | Unassigned cortex, very small vessel labels and white matter hypointensities |

The groups support navigation. **193 counts source labels.** A single label can cover multiple anatomical areas or disconnected pieces. A fluid-space label represents a segmented space. A sulcal parcel represents cortical tissue assigned to that sulcus. Shared borders are algorithmic divisions and will appear as new exposed surfaces if parts are separated.

The [Destrieux method](https://doi.org/10.1016/j.neuroimage.2010.06.010) and [FreeSurfer parcellation guide](https://surfer.nmr.mgh.harvard.edu/fswiki/CorticalParcellation) explain the cortical labels. The catalog keeps the short name, hemisphere, `ctabIndex` and full `labelId`. For cortical labels, add the table index to 11100 for the left side or 12100 for the right. Index 42 is an unused medial-wall entry. The remaining cortical indices 43–75 correspond to rows 42–74 of the paper’s Table 1. Keeping that distinction prevents an off-by-one label shift near the poles and sulci. No functional localization has been inferred.

For other labels, see [Fischl et al. on automated segmentation](https://pubmed.ncbi.nlm.nih.gov/11832223/). The released statistics table omits six present codes. We verified 2 and 41 for cerebral white matter, 3 and 42 for generic cerebral cortex and 1000 and 2000 for unassigned cortical samples against the [FreeSurfer code dictionary](https://github.com/freesurfer/freesurfer/blob/18761d34d14d62216ec1ca3b0056fb9b04ea2f59/distribution/FreeSurferColorLUT.txt). No dictionary or palette file is redistributed.

### Visible uncertainty

- Five labels cover fewer than 100 voxels. Their titles show the voxel count. The two generic cortical labels contain 12 and 10 voxels. The left and right vessel labels contain 10 and 4 voxels. Neither identifies a full vessel. The left inferior lateral ventricle label has 53 voxels.
- The two unknown cortical labels contain 365 and 476 voxels. The intensity category for white matter hypointensities has 4,210 voxels. Its cause and significance are unknown.
- Seventy-five masks have multiple connected components when all 26 neighboring voxels are considered. `components26` records the count per label. Every component is retained. Isolated pieces can reflect segmentation error.
- The published volume has 193 nonzero integer codes. None are dropped, merged or divided. Code zero is background. Black gaps can therefore mean absence of a label. No tissue or missing signal is inferred there.
- Volume estimates are voxel counts divided by 1,000 for mL. They use the released voxel labels. FreeSurfer statistics can also apply other estimators, so their reported volumes may differ.

## Geometry and intensity

Both MGZ files have shape 256 × 256 × 256, identical scanner [voxel-to-RAS transforms](https://surfer.nmr.mgh.harvard.edu/fswiki/CoordinateSystems) and 1 mm spacing in each direction. Native indices `(i,j,k)` increase toward left, inferior and anterior. The build permutes and flips into atlas order `(s,r,c) = (255-j,k,i)` without resampling. The grid center is halfway between voxels 127 and 128. The viewer uses `(x,y,z) = (c-127.5,s-127.5,r-127.5)` in millimeters, followed by conversion to meters for GLB. Positive axes point left, superior and anterior. Axial and coronal images with increasing column from left to right use the radiological convention. A neurological layout would reverse the horizontal direction.

The `context.gz` file stores 256³ unsigned bytes in slice, row, column order. Its support is restricted to the 1,494,006 labelled voxels. The `sections.gz` file uses the [same sparse format as the torso CT](ct-atlas.md#coordinates-and-grayscale), with `intensitySha256` for each MRI sample block. Both preserve the original 8-bit values inside every mask. Context and section values are identical there. Labels are mutually exclusive.

Marching cubes at 0.5 extracts each surface with one layer of empty padding. Every vertex takes a nearest labelled sample, breaking ties by slice, then row, then column. The atlas converts that display gray from sRGB to 16-bit normalized linear RGB for the GLB vertex colors. Lighting can alter the apparent brightness. The 193 meshes retain 1,249,100 vertices and 2,514,224 oriented triangles. The encoder checks sampled colors, triangle orientation and per-axis position error below 0.003 mm after Draco decoding. That last bound measures packing precision. The processed MRI grid remains 1 mm.

## Build and verification

Use a Python environment with NiBabel, NumPy, SciPy and scikit-image, plus Node and curl. The tested environment used Python 3.14.6. From the repository root run

```sh
python3 -m pip install numpy==2.5.5 scipy==1.18.1 nibabel==5.5.0 scikit-image==0.26.0
npm ci --prefix pipeline
python3 pipeline/build-brain-mri.py
node tests/check-brain-mri.mjs
```

The [builder](../pipeline/build-brain-mri.py) downloads the 200,458,605-byte archive to the ignored cache `pipeline/.cache/brain-study/` and verifies its SHA-256 before reading the five entries. It uses shared [volume functions](../pipeline/volume.py) and the [mesh packer](../pipeline/build-ct-atlas.mjs) with a separate MRI configuration. No torso data or local FreeSurfer installation is needed. The packaged assets total 13,591,880 bytes. A second build from the cached archive reproduced all 196 file and catalog hashes.

The [offline test](../tests/check-brain-mri.mjs) decodes every mesh with the bundled browser decoder, checks label IDs, verifies sidedness and checks every masked sample against the context. It reconstructs the full native big-endian int32 segmentation and the masked uint8 grayscale in original voxel order. Their expected hashes come from reading the decompressed MGZ payloads directly after the 284-byte header and setting intensity to zero where the source class is zero. Four sagittal, four coronal and four axial sections were also visually checked. These checks establish fidelity to the released data. No independent clinical review of this participant’s segmentation is recorded.
