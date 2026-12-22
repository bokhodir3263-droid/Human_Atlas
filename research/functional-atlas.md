# Looking inside moving organs

Reviewed 19 December 2026. These studies answer different questions. A label defines a region in the publisher's coordinate system. A photograph records appearance under the conditions of collection. A motion estimate describes one sequence. Clinical interpretation needs independent validation.

## Start with a question

| Question | Open locally | Evidence and resolution | What remains unknown |
|---|---|---|---|
| What did a heart look like at this depth? | [Heart and pericardium](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/sio-heart-and-pericardium?axis=z&cut=44&sections=1) | [Höhne et al., VOXEL-MAN v1](https://www.virtual-body.org/segmented-internal-organs/) aligned photographs, labels and frozen CT, 1 mm grid, one male donor | Living colour, histology, motion and calibrated Hounsfield units |
| How does the left ventricle label change? | [Heart in motion](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/beat?sections=1&play=1) | [Duke PROMISE via MONAI Physio](https://github.com/Project-MONAI/monai-physio/blob/e9ac83f1edbec787b2f6f242f2feade7cbc45e33/data/Duke-Heart-4DLabelmaps/README.md), ten gated phases with five labels each. The displayed LV volume uses the full voxel count. | Individual blood flow, muscle forces, valve excursion and scan intensities |
| Which lung regions move most in this breath? | [Displacement from end exhalation](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/breath?phase=5&displacement=1) | [Duetschler et al.](https://doi.org/10.1002/mp.15591), 11 deformably registered MRI-derived surface states at 2.25 samples/s. Displacement measures Euclidean distance from the same vertex in state 13. | Airflow, gas exchange and tissue strain. Motion of a surface vertex is a registration estimate. |
| Where does a ray meet the optical axis? | [Lens and rays](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/eye?rays=1&target=near) | [Aguirre's schematic human eye](https://github.com/gkaguirrelab/gkaModelEye/tree/15cabea5e050c5cded9a31bed64b9e66e74c2f93) at 17 settings. Change object distance separately from the lens setting. | Neural responses, retinal vision and measured dynamics. The [iris photo](https://commons.wikimedia.org/wiki/File:030608_Pupil.jpg) supplies illustrative colour only. |

Try a controlled comparison. Open the frozen heart, hide the pericardium, set the cut to 44%, then switch between **Specimen color** and **Frozen CT**. Keep the camera and plane fixed. Use **Three planes** to inspect the location in two other directions. Toggle **Whole** to restore the shell. Switch to **Heartbeat** to visit a different person and study. The atlas deliberately makes no point-to-point correspondence across those studies.

## Why the original surfaces appeared hollow

GLB triangle meshes encode boundaries. A graphics clipping plane rejects fragments and leaves a hole at the cut. A uniform material and averaged lighting normals remove local variation from the appearance. A rigid mesh with a single state has no timing or mechanical model.

1. [Photographed specimens](textures.md) use 27,141,327 retained voxels in each of two modalities. Faces come from the original labels and image samples. Colour on the mesh is a nearby-sample approximation under artificial lights. A face is an unlit reslice.
2. [Gated heart sections](cardiac-sections.md) use full-grid labels. The playback mesh samples a coarser lattice. The source algorithm produced segmentations, which can contain errors. A computational valve plane in the separate 24-region heart identifies a numerical boundary. It cannot establish leaflet anatomy.
3. [Respiratory motion](respiration.md) and [optics](eye.md) retain their own published or modeled geometry. The two lungs share a coordinate system. Eye surfaces and ray diagrams share a lens profile. No photographic colour is transferred to the lung sequence or beating heart.
4. Other indexed surfaces in the tree use plane–triangle intersections. Edges are joined by shared index pairs. Nested loops alternate filled domains and holes. The renderer omits a face when an intersection has an open or branching contour. These planar fills communicate shape only. The user can still encounter open geometry, true cavities, missing labels or sections entirely between structures.

## Design references and verification

The eleven X links below were reviewed through their public post text. Direct media access was unavailable. The table describes reported ideas and their use in the design. No video, inferred depth, marketing claim or generated anatomy was used as source data.

| Reference | Useful idea | Disposition |
|---|---|---|
| [Humanoit](https://github.com/azakhary/humanoit) | Layered editing, rigging and surface appearance | Inspect [component rights](https://github.com/azakhary/humanoit/blob/main/LICENSES.md) individually. The editor license does not grant general permission to redistribute all its human assets. The stylized skin maps cannot establish human tissue structure. |
| [0x_rody](https://x.com/0x_rody/status/2132580879448850593) | Agent-controlled anatomical scene | Return stable IDs and confirm the resulting renderer state. Retain source coordinates and attribution. |
| [thegreatest_sv](https://x.com/thegreatest_sv/status/2132093428347404408) and [sorenxet](https://x.com/sorenxet/status/2132254885533888538) | Synchronized hand layers | A visible skin pose cannot uniquely identify internal tendon paths. Require a licensed anatomical rig, attachments, measured joint frames and independent validation before adding motion. |
| [HamidoAI1](https://x.com/HamidoAI1/status/2132394554414256346) | Peel anatomy by layer | Show pericardium removal as a reversible named-part action. Retain the isolated whole reference. |
| [DrNassiriAfshar](https://x.com/DrNassiriAfshar/status/2131817339440255256) | Broad claims about AI and medicine | Treat as commentary. No medical outcome, diagnostic accuracy or treatment claim is established. |
| [ProfBuehlerMIT](https://x.com/ProfBuehlerMIT/status/2132009528774234163) | Interactive connections across scales in a fracture proof | A graph can show where one result depends on another. A theorem graph supplies no anatomical measurements. Use explicit published IDs for atlas links. |
| [knoblekonde](https://x.com/knoblekonde/status/2132328765233430793) | Cardiac cycle | Display the sample index, gated phase and measured label count. No assumed blood velocity. |
| [Google DeepMind](https://x.com/GoogleDeepMind/status/2112974723659247896) | Layer controls and interior views during motion | The individual datasets, registration errors and licenses could not be established from the post. The atlas keeps study controls active during playback and separates donors. |
| [InferamAI](https://x.com/InferamAI/status/1789480361291899277) | Dynamic X-ray views | Projected motion and recovered 3D deformation are different observations. No X-ray exposure or imaging protocol is recommended here. |
| [Tomoki Itamiya](https://x.com/t_itamiya/status/2134295544663355881) and [lab demonstration](https://www.youtube.com/watch?v=xmE9e8vfyDQ) | Coordinated 3D and multiplanar heart views | Implemented orthogonal planes. Oblique MPR, simulated radiographs and HU thresholding would need appropriate intensity data and further validation. No KaloLumen code was copied. |
| [Fatih Dinc](https://x.com/fatihdin4en/status/2133982747299615040) and [Gallent et al., preprint](https://arxiv.org/abs/2612.26318) | Audit which evidence drives an image model | The paper examines confounding features in radiology. It does not validate this atlas. Keep the masks, imagery and provenance inspectable and test their alignment. |

## Open-source engineering options

| Project | Fit | Decision and next validation |
|---|---|---|
| [Three.js](https://threejs.org/) and [lighting and material skills](https://github.com/CloudAI-X/threejs-skills) | Local renderer, materials and camera lighting | Retain the pinned renderer. Later-version skill examples were evaluated as references. Preserve source vertices and use photographic colour only where documented. |
| [Lucide](https://lucide.dev/license) and [Health Icons](https://healthicons.org/) | Tool and anatomical pictograms | Bundle a small offline subset with [licenses and build steps](../app/vendor/icons/README.md). Icons have no anatomical evidentiary value. |
| [ashemag/human-atlas](https://github.com/ashemag/human-atlas), [three-mesh-bvh](https://github.com/gkjohnson/three-mesh-bvh) | Batching, interactive selection and faster intersections | Compare draw calls, time-to-first-selection, memory and flag correctness before converting the 2,695-part body. A new spatial index must preserve picking through cut planes. |
| [Cornerstone3D](https://github.com/cornerstonejs/cornerstone3D) and [vtk.js](https://github.com/Kitware/vtk-js) | Native medical image navigation and volume rendering | Good candidates for oblique MPR and DICOM studies. Verify patient axes, units and landmark positions against the original volume. Keep large optional code off the first load. |
| [4D-Lung v2](https://www.cancerimagingarchive.net/collection/4d-lung/) | CC BY 3.0 respiratory CT and RTSTRUCT, 20 subjects | The full download exceeds 180 GB. A separately credited single-case benchmark would need per-phase alignment checks. Do not use a radiotherapy cohort as a healthy population model. |
| [OpenSim](https://github.com/opensim-org/opensim-core) and [Pulse](https://pulse.kitware.com/) | Musculoskeletal mechanics and physiology | Check individual model rights and validation ranges independently of engine licenses. Validate joint centers, tendon routing and force data before visualizing predictions. Keep any simulation trace apart from imaging. |

## Release checks and remaining work

[The tests](../tests/README.md) verify retained data, transforms, controls and selected browser behavior. They cannot establish anatomical completeness, clinical fitness or learning outcomes. Primary gaps are full-body matched photographic volumes, moving valve leaflets and vascular flow in the same gated heart, measured airway and diaphragm motion in MRI4, eyelids and extraocular muscle dynamics, and validated whole-body joint mechanics. Independent anatomical and ophthalmic review is still needed.
