# Breathing chest with matched CT sections

The [chest study](../data/catalog/breath-images.json) follows one person with non-small cell lung cancer through ten respiratory phase bins. Every surface, grayscale sample and section in a given phase belongs to the same CT series. The [volunteer MRI study](respiration.md) remains a separate example.

The CT collection provides images and corresponding region boundaries under one open license. The [volunteer MRI archive](https://doi.org/10.5281/zenodo.5016294) provides moving surfaces and reference masks without matching tissue intensities. The [ETH Zürich 4D MRI examples](https://vision.ee.ethz.ch/datsets/4dmridata.html) restrict reuse to academic research. Neither source supplies the intensities in this CT view.

## What the images show

[The Cancer Imaging Archive](https://www.cancerimagingarchive.net/collection/4d-lung/) describes respiration-correlated fan-beam CT, 3 mm slices and treatment regions delineated by a radiation oncologist. Each selected DICOM region carries the generation tag `SEMIAUTOMATIC`. These are treatment contours, with uncertainty from imaging, respiratory binning, delineation and conversion to a voxel grid. The [associated study](https://pmc.ncbi.nlm.nih.gov/articles/PMC3647023/) describes the phase-binned acquisition method.

| In the viewer | Source name before the phase suffix | What can be inspected |
| --- | --- | --- |
| Left lung | `LLung` | Left lung treatment region and CT intensities within it |
| Right lung | `RLung` | Right lung treatment region and CT intensities within it |
| Heart | `Heart` | One heart contour per respiratory phase. No chamber labels or cardiac timing |
| Trachea | `Trachea` | The source airway contour reaches the superior scan edge |
| Esophagus | `Esophagus` | The contoured segment within this study |
| Tumor | `Tumor` | The tumor region drawn for this individual |

The viewer repeats 0% through 90% at an illustrative 400 ms per step. Phase percentage is a position within a breathing cycle. The acquisition groups images by phase, so the loop cannot establish an individual's breathing rate. Each phase has its own surface. There is no interpolation or assumed vertex correspondence across phases.

At 0% the combined lung contours include about **5,052 mL** of voxels. At 50% they include about **4,216 mL**. The atlas multiplies the count of included voxel centres by 0.9766 × 0.9766 × 3 mm³ and divides by 1,000 to obtain mL. The left and right masks share no voxels in any phase. The atlas rounds the combined volume after adding the two sides. The difference describes the changing treatment regions. It cannot establish tidal gas volume, airflow, diagnosis or a healthy reference range. Apparent motion also includes uncertainty in the contours.

CT brightness is a display of X-ray attenuation. This study has no optical color data. Bright streaks and changes in texture can reflect imaging artifacts. The wider image includes part of the upper abdomen. Liver, diaphragm, lobes, individual bronchi and vessels have no separate contours in this view. The single-plane `Carina` region, `Cord`, `LN`, `MarkerA`, `MarkerB`, `MarkerC` and the phase-specific `Vertebra` label are excluded from the selectable surfaces. The catalog lists exclusions per phase.

## Matching images and regions

1. The builder checks all 1,420 CT slices and 10 radiation therapy structure sets against the [original DICOM SHA-256 hashes](../pipeline/build-breath-images.json). Their study and frame-of-reference identifiers agree. Each structure set points to a specific CT series. The builder checks all 142 image identifiers per phase and resolves each selected polygon to the exact CT slice it references. Empty entries in the series-level reference list carry no image identifier. No selected polygon lacks a slice reference.
2. The [DICOM image plane](https://dicom.nema.org/medical/dicom/current/output/chtml/part03/sect_C.7.6.2.html) defines pixel centres in patient millimetres. In the original grid, increasing column, row and sorted slice point left, posterior and superior. The first centre is at (−269.7, −267.118, −262.5) mm. The catalog stores that affine. Display coordinates in metres are (left, superior, anterior), obtained as `(x, z, −y) / 1000`. The origin and scale stay fixed in all phases.
3. All 4,373 selected polygons are `CLOSED_PLANAR`. The builder accepts less than 0.001 mm of through-plane coordinate rounding and fills the union of polygons for each label at original pixel centres. It does not infer holes from contour order or apply the [separate DICOM XOR rule](https://dicom.nema.org/medical/dicom/current/output/chtml/part03/sect_C.8.8.6.3.html). Within-label repeat counts are stored as `repeatedPixels`. Different treatment regions overlap at 5,016 to 9,089 voxels per phase. Both assignments survive in those places.
4. Marching cubes at level 0.5 extracts the full-resolution binary boundary. One layer of empty padding closes edges for display, including the cropped trachea. A closed end at a scan boundary has no anatomical significance. All 5,781,564 generated triangles are retained across the ten phases. Draco encodes positions at 18 bits per mesh. The packer decodes and checks every vertex against the source position within 0.002 mm per axis. That is a compression tolerance. Image resolution and delineation limit anatomical accuracy.
5. The CT display uses the recorded rescale slope 1 and intercept −1,000, then maps the range [−1,000, 500] to [0, 255], rounding and clipping. These 8-bit display values lose intensity information. A surface vertex samples the nearest included voxel at its grid crossing. Ties use slice, row and column order. The GLB stores equal linear RGB channels as normalized 16-bit values converted from the display gray. Lighting in the 3D viewer can affect apparent brightness.

## Offline representation

Each phase contains three files. The full section grid is 142 slices × 512 rows × 512 columns, with rows reversed for anterior-positive display. Its first centre is (−269.7, −262.5, −231.9246) in viewer millimetres.

- `ct-breath-N.glb` contains the six named CT-colored surfaces.
- `ct-breath-N.gz` contains full-grid samples inside each region. Label blocks follow catalog order. Each has a little-endian array of unsigned 32-bit deltas between flattened run starts, then unsigned 16-bit run lengths and one grayscale byte per included voxel. Runs follow ascending slice, row and column. Each label starts a new delta sequence at zero.
- `context-N.gz` contains a cropped background in the same order and display window. The first sample is at index (6, 99, 75). Its shape is (122, 100, 132) and stride is (1, 3, 3). It includes both lung masks and samples every third row and column. The superior limit is just above the lung outlines. Some tracheal and esophageal contours continue beyond the background crop.

Together the 30 files occupy 44,622,329 bytes. The portal distributes the de-identified source studies. This adaptation includes no original DICOM headers, raw download archives, facial reconstruction or patient names.

## Rebuild and verify

From the repository root, use Python with NumPy, SciPy, scikit-image and pydicom, plus curl and the Node dependencies in [pipeline](../pipeline/README.md). The conversion was tested with Python 3.14, NumPy 2.5.5, SciPy 1.18.1, scikit-image 0.26.0 and pydicom 3.0.1.

```sh
npm ci --prefix pipeline
python3 pipeline/build-breath-images.py
node tests/check-breath-images.mjs
```

The first build fetches about 299 MB from the public TCIA API into the ignored `pipeline/.cache/breath-images/` directory. The server makes ZIP files on demand. Checksums apply to each original DICOM object inside, with CT slices listed in ascending patient Z. The builder verifies the archive license, identity-removal flags, physical grid, contour references and file hashes before exporting. The [packing stage](../pipeline/build-breath-images.mjs) uses the atlas's existing Draco setup. The [offline test](../tests/check-breath-images.mjs) uses the browser's vendored decoder and needs no installed npm packages. It checks all 2,891,056 vertex colors against the region samples and all 2,251,774 coincident samples between the section masks and the background.

## Citation and terms

Hugo, G. D., Weiss, E., Sleeman, W. C., Balik, S., Keall, P. J., Lu, J., & Williamson, J. F. (2016). *Data from 4D Lung Imaging of NSCLC Patients* (Version 2) [Data set]. The Cancer Imaging Archive. [DOI 10.7937/K9/TCIA.2016.ELN8YGLE](https://doi.org/10.7937/K9/TCIA.2016.ELN8YGLE).

The [4D-Lung collection](https://www.cancerimagingarchive.net/collection/4d-lung/) distributes CT images and treatment contours under [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Credit the data creators and TCIA, preserve the citation and identify adaptations. The [TCIA usage policy](https://www.cancerimagingarchive.net/data-usage-policies-and-restrictions/) prohibits identifying or contacting participants. This is an educational view of one case.
