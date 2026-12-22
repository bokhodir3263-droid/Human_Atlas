# Human Atlas implementation review

19 December 2026 · local working copy on main, based on `013b9f9`. This review updates the earlier [design brief](atlas-gap-analysis.md). See [design and live views](../DESIGN.md), [catalog coverage](coverage.md), [attribution](../ATTRIBUTION.md) and [provenance](../data/PROVENANCE.md).

## What changed

| Mode | What works locally | Boundary |
|---|---|---|
| [Regional anatomy](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/anatomy) | 2,695 individually addressable meshes, nine layer controls, 11 region choices, linked profiles, attachment overlays and six nerve maps | 273 profiles contain 649 unreviewed entries. The 578 nervous-system meshes include branches and central structures. The 129 organ-layer parts are mesh components. Neither number is a completeness score. |
| [CT sections](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/sections/F/chest) | Synchronized axial, sagittal and coronal planes with region jumps, zoom, intensity windows, maximum projection, voxel readout and direct links | One female series from head to feet and one male series ending in the thighs. Width of the scanner field cuts off some arm edges. The native axial plane uses 1 mm spacing. Reformations use 2 mm display data after the initial 4 mm preview. |
| [Body models](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/body/bp3d) | Three body references, five quick views, projected landmarks, focus, model locator and a target-plane scale | Each reference has incomplete coverage. Some labels identify model parts without ontology definitions. |
| [Dissect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/body/bp3d/dissect) | Layer visibility, opacity, isolation, hiding, cut plane and controlled separation | Cutting hides triangles beyond a plane. It cannot reveal missing internal anatomy. |
| [Microscope](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/microscope/em) | Three human immunostains, a published islet figure and a human cell-line volume with two organelle annotations | The HeLa field is a small region of a cultured cell. The stained sections have no bundled cell segmentation. |
| [Radiology](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/radiology/ct/pancreas) | Orthogonal CT and central T1 MRI sections, crosshair, contrast, maximum intensity projection, and 66 CT region masks with 3D boundaries | A single CT and one partial MRI, reduced to 8-bit display data. No diagnosis or normative inference. |
| [Physiology](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/physiology) | A real 10-second ECG with 12 leads, sampling, seeking and playback speeds | One participant, independent of all images. No organ animation inferred from the signal. |
| [Molecular](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/molecule/3I40/2) | Ten deposited structures, atom serials, local environment and distances in Å | Fitted atomic coordinates, subject to the limits of each experiment. The synthetic DNA example has its own label. |
| [Compare](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/compare/pancreas/islet) | Any two of eight imaging or signal records, independent controls and a source under each view | Does not align specimens, compare 3D body models or perform statistical tests. |
| [Learn](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/learn/kidney) | Eleven kidney stops, eight pancreas stops and three blood stops with a source-aware step control and recall checks | Blood begins at marrow. None follows one person all the way to atomic resolution. |
| [Research](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/research) | Search records, open original sources, download local data, inspect licenses, transformations and SHA-256 fingerprints | Published data provenance and human expert review are distinct. |
| [Presentation](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/present) | Save views from All views, rename, reorder, step, play at an interval and loop | Local browser storage. No sharing service or cloud account. |

## How a path earns a transition

| From | Next evidence | Why the transition is permitted |
|---|---|---|
| HRA male reference to kidney | [ESRF whole kidney](https://doi.org/10.15151/ESRF-DC-2008212555) | Same organ class. S-20-28 is a separate specimen. |
| Whole kidney to [VOI-04](https://doi.org/10.15151/ESRF-DC-2191835557) | 10 µm, then 2.5 µm | Same donor. The two regional pieces have a verified grid relationship. Placement in the whole scan remains unresolved. |
| Collecting duct drawing to principal cell to AQP2 | [HRA marker evidence](../data/catalog/journey.json), [HPA AQP2](https://www.proteinatlas.org/ENSG00000167580-AQP2/tissue/kidney), [4NEF](https://www.rcsb.org/structure/4NEF) | The HRA table proposes a marker. Independent staining is evidence at tissue scale. The structural experiment used separately expressed protein. Serial 494 is ASN A 68 Cα. |
| HRA female pancreas to CT to illustrated endocrine tissue | [TotalSegmentator v2](https://doi.org/10.5281/zenodo.8367088) and the [HRA tissue library](../data/catalog/tissue.json) | The independent CT mask and the tissue drawing share an anatomical name. Neither locates a beta cell in the CT. |
| Pancreatic beta cell to insulin | [HPA INS](https://www.proteinatlas.org/ENSG00000254647-INS/tissue/pancreas), [de Boer et al., Fig. 1](https://doi.org/10.1038/s41467-020-16287-5), [3I40](https://www.rcsb.org/structure/3I40) | The figure identifies cell types and granules in several donors. Its elemental maps do not identify atoms in an insulin molecule. The separate insulin structure supplies GLY A 1 Cα, serial 2. |
| Marrow to hemoglobin | [HPA HBB](https://www.proteinatlas.org/ENSG00000244734-HBB/tissue/bone+marrow) and [4HHB](https://www.rcsb.org/structure/4HHB) | A shared protein subject connects separate experiments. The route ends at heme Fe, chain B, residue 148, serial 4475. |

The [COSEM](https://registry.opendata.aws/janelia-cosem/) sample is an independent branch. Its intensity data and annotations have matching scale and translation across the source grids. The [CellMap storage conventions](https://janelia-cellmap.github.io/cellmap-schemas/cellmap-conventions/s3-overview/) identify the specimen. None of these fields identifies a matching kidney cell.

## Technical choices from open projects

- The [reference atlas](https://the-human-atlas.openai.chatgpt.site/#body) informed the organization around a stage, search and context. The [shared demo](https://x.com/azakhary/status/2133222828396724334) served as visual inspiration only. No geometry, textures or biological claims were taken from either.
- [HRA](https://github.com/hubmapconsortium/hra-kg) supplies anatomical reference objects and drawings. Keep the separately licensed BodyParts3D files independent. [Z-Anatomy](https://github.com/Z-Anatomy/The-blend) warrants asset-by-asset provenance checks before expanding coverage.
- [meshoptimizer](https://github.com/zeux/meshoptimizer) and [glTF Transform](https://gltf-transform.dev/) produce navigation meshes offline. Three.js handles GPU picking, original detail, the volume shader and the surface renderer. The direct voxel boundary calculation avoids introducing a smoothed boundary unsupported by the grid.
- [Neuroglancer](https://github.com/google/neuroglancer), [OME-Zarr](https://ngff.openmicroscopy.org/latest/) and [Vitessce](https://github.com/vitessce/vitessce) are relevant to the next move from local crops to chunked multiscale fields and spatial assays. An external pyramid needs validated metadata, immutable versions, byte limits and a reliable local fallback.
- [3Dmol.js](https://github.com/3dmol/3Dmol.js) draws the current PDB files. Evaluate [Mol*](https://github.com/molstar/molstar) with mmCIF for larger assemblies and richer experimental quality displays. Atom identity must survive any format change.
- [PTB-XL v1.0.1](https://physionet.org/content/ptb-xl/1.0.1/) supplies the actual time series. A future [OpenSim](https://github.com/opensim-org/opensim-core) model would be a separate simulation with stated inputs, validation and limitations. Physiological data do not justify arbitrary motion of anatomy.

## Performance and checks

These numbers are bytes of model files for the initial layer selection. They exclude scripts, images and other HTTP traffic.

| Reference | Original | Navigation | Reduction |
|---|---:|---:|---:|
| BodyParts3D | 11,942,212 | 1,192,524 | 90.0% |
| HRA male | 19,077,524 | 8,484,184 | 55.5% |
| HRA female | 24,423,036 | 16,711,460 | 31.6% |

A selected system upgrades to its original GLB before displaying dimensions. An on-demand worker builds 3D label boundaries. Binary field reads use a bounded 32 MiB cache. The display preview is separate from scientific data. Large originals, HiP-CT pieces, PDB entries and the active WebGL scene consume additional memory.

Run the [test instructions](../tests/README.md). Checks include wire-format integrity, all 39 model groups, 68 masks, 4 JPEGs, ECG lead checksums in the builder, signed-volume checks, 27 tissue diagrams, ten coordinate files, all 22 guided stops and phone-width layouts. Headless Chrome and local loopback timings are not physical-device performance measurements.

## Regional data checks

The separate GPL viewer is adapted from [Live Anatomy Atlas](https://github.com/musi27/live-anatomy-atlas/tree/a2b1f79ad94269ce78f7b10a36501644f874216e). Its license, source archive, upstream credit and omissions are linked from Credits. A layer can be viewed alone. A named mesh is independently selectable, including its side. Study profiles can cover multiple parts. Named muscle–nerve pairs with an additional university reference show the reference beside the relationship. The remaining claims still require review. The anatomy view redraws on demand. No claim about frame rates on a physical phone has been verified.

The [Visible Human scans](https://doi.org/10.7910/DVN/3JDZCT) use 2,979 checksummed DICOM inputs. Only reduced context grids and nearby native axial data are loaded in the browser. CT and anatomical models use separate coordinates. Moving from the pancreas to an islet, β cell and insulin changes specimens and scale. See [provenance](../data/PROVENANCE.md) for checks and omissions.

## Highest-value remaining work

1. Obtain independent review of laterality, segmentation interpretation, cell assignments and every cross-scale transition. Leave reviewer fields empty until review occurs.
2. Verify the HiP-CT whole-organ transform using fiducials in the original viewer. More organs need their own validated multiscale evidence and accessions.
3. Measure anatomical completeness against a licensed reference hierarchy. Report absent structures alongside present ones. Resolve the HRA brain-part mappings at the source.
4. Replace the largest navigation groups with spatially paged data after testing geometric deviation and thin-structure retention. Profile memory, picking, and gesture latency on physical phones and low-end GPUs.
5. Complete keyboard, screen reader and user testing with learners and practitioners. Measure understanding of specimen changes. Keep real records, illustrations and simulations clearly distinguished.
