# A squat from OpenCap

Scrub from **1.70 to 2.46 s** in the source timeline, 0.76 s into the replay. The fitted right knee angle increases from **2.89° to 79.52°**. The left knee reaches 79.49° at the same instant. The modeled centre of mass moves from 1.106 to 0.774 m above the ground plane. Right hip flexion reaches 97.98°. The figure reaches a standing pose again at 3.20 s.

The table provides a fitted motion. A nearly equal pair of knee angles cannot establish equal loading of the legs. Force plates, joint moments, EMG and muscle activation measurements are unavailable in this example.

## Source and scope

The [OpenCap Moco example](https://github.com/opencap-org/opencap-processing/tree/72b5416bf6172fe3d9b42b01e1a02252362b20fc/Moco) pairs a processed OpenCap inverse kinematics trajectory with a model. [Uhlrich et al. (2023)](https://doi.org/10.1371/journal.pcbi.1011462) describe the OpenCap method, its validation and sources of error. Video-based estimation locates landmarks, reconstructs a three-dimensional marker set and fits model coordinates. The distributed example provides the resulting coordinate table. It does not identify the individual, assign the trial to a specific validation condition or provide participant-specific accuracy estimates.

| Source | Use |
|---|---|
| [exampleSquat.m](https://github.com/opencap-org/opencap-processing/blob/72b5416bf6172fe3d9b42b01e1a02252362b20fc/Moco/exampleSquat/exampleSquat.m) | The authors select 1.70–3.20 s as a standing-to-standing interval for one squat. |
| [squats1_videoAndMocap.mot](https://github.com/opencap-org/opencap-processing/blob/72b5416bf6172fe3d9b42b01e1a02252362b20fc/Moco/exampleSquat/squats1_videoAndMocap.mot) | 151 consecutive samples from the 801-row input, 100 Hz, both endpoints included. |
| [LaiArnoldModified2017_contacts.osim](https://github.com/opencap-org/opencap-processing/blob/72b5416bf6172fe3d9b42b01e1a02252362b20fc/Moco/models/LaiArnoldModified2017_contacts.osim) | The example's segment frames, scale factors, mass distribution, joint definitions, couplings and muscle geometry. The model mass totals 78.2 kg. Measured participant mass is unknown. |
| [OpenSim visual geometry](https://github.com/opensim-org/opensim-core/tree/7e60ab548bd77562a78d1fdac1447a7bec64c17f/Bindings/Java/Matlab/OpenSenseExample/Geometry) | 81 display surfaces with exact filename matches. Each uses the OpenCap model's own scale in its local frame. No body scale, position or load comes from the walking or running trials. |

**Source discrepancies.** One introductory comment in the script calls the data walking. The [upstream overview](https://github.com/opencap-org/opencap-processing/blob/72b5416bf6172fe3d9b42b01e1a02252362b20fc/Moco/README.md), selected file, timing instructions and movement identify the example as squatting. The table declares angles in degrees. The two dependent knee `_beta` columns numerically match the corresponding knee angles in radians to within 0.000000006 radians across the file. The builder checks the selected values and derives both dependent coordinates using the model's 1:1 constraints. It preserves the 33 independent source coordinates.

The upstream tracking workflow applies a low-pass filter, changes muscle properties, welds toe joints and solves an optimal-control problem. Here the input poses are evaluated directly in the supplied model. No further filtering, toe welding, simulated contact or solver output enters the playback. The metatarsophalangeal angles stay essentially fixed at −7.5° over this interval. The first and final poses differ. The loop resumes at the beginning without adding frames.

## Reading the anatomy

The model credits [Rajagopal et al. (2016)](https://doi.org/10.1109/TBME.2016.2586891). See [Lai et al. (2017)](https://doi.org/10.1007/s10439-017-1920-7) for high-flexion modeling and [Seth et al. (2018)](https://doi.org/10.1371/journal.pcbi.1006223) for OpenSim. The 22 bodies include separate moving patellae. The head moves with the torso and the hands have welded wrists. Arm movements are present. The 80 musculotendon paths are confined to the lower limbs.

Every frame stores an independent ground transform for each named body, the child-side origin for each joint and an OpenSim centre of mass. Translation uses metres, +Y is up, +Z is the subject's right and the quaternion order is XYZW. These are model estimates. Small discrepancies between the display soles and a drawn ground plane cannot support contact or balance judgments.

The GLB retains 30,999 vertices and triangulates 52,997 source polygons into 61,283 triangles. It preserves the polygon boundary and minimizes total triangle area per face. Normals use normalized inverse-transpose scaling. On 514 triangles the geometric normal and sum of the supplied vertex normals point into opposite hemispheres. The material displays both sides. The meshes are generic visual surfaces with model scale factors.

## Signals and checks

The 179 signals include 30 angles, 3 translations, 80 musculotendon lengths and 66 signed moment arms. Lengths come from OpenSim. The displayed polylines include active path points and wrapping samples. The maximum difference between a rendered polyline and its model length was 9.7648 mm. Use the length trace for quantitative reading.

At each sample the builder evaluates signed moment arms in OpenSim and checks the negative central length derivative at two angular steps, 0.0001 and 0.00005 radians. Positive values mean tension contributes torque in the positive coordinate direction. A discrepancy greater than 0.1 mm on either side excludes both sides of the pair. This threshold is a numerical screen. It cannot establish subject-specific accuracy. See [Sherman, Seth and Delp (2013)](https://doi.org/10.1115/DETC2013-13633).

Of 41 bilateral candidates, 33 passed. The [catalogue](../data/catalog/squat.json) retains the worst checks for each included signal and reports all eight rejected pairs. Both gastrocnemius heads failed for ankle and knee. Gracilis failed for knee, the middle gluteus maximus path for hip flexion, and adductor longus and brevis for hip adduction. No muscle forces are inferred.

## Reproduce and verify

Run `uv run pipeline/build-squat.py` and then `node tests/check-squat.mjs`. The builder checks both source revisions, input checksums, the upstream time window, model constraints, mesh references and moment-arm derivatives. The Node test works offline and verifies the GLB, every fitted transform, model mass centre, joint and muscle endpoints, sample values and recorded numerical checks. A clean build reproduced the distributed outputs byte-for-byte on the build host.

Credit Stanford University and the Authors, Carmichael Ong, Antoine Falisse and Scott Uhlrich for the OpenCap example, and the OpenSim and model authors. Preserve the [OpenCap Apache license](../data/squat/LICENSE.md), [OpenSim Apache license](../data/squat/LICENSE.txt), [OpenSim notice](../data/squat/NOTICE), source links and transformation record.
