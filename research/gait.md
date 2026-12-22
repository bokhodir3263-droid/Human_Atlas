# Walking, a single human movement trial

This study follows **1.13 seconds of one overground walk**. Move the playhead to 1.10 s in the source timeline, 0.62 s into playback. The right knee angle is about 72.1° and the right vertical ground force is zero. The left force plate signal is about 781.5 N. Compare those signals with the right knee moment of −9.58 N·m. A force plate measures the external load. The knee moment comes from inverse dynamics. The two quantities have different units and physical meanings.

All four values come from the same timestamp in the [OpenSim Moco walking example](https://github.com/opensim-org/opensim-core/tree/7e60ab548bd77562a78d1fdac1447a7bec64c17f/OpenSim/Examples/Moco/example3DWalking). The [catalogue](../data/catalog/gait.json) stores each source column and method beside its identifier. This is one worked example. It cannot establish normal ranges or diagnose a gait disorder.

## Evidence

[Rajagopal et al. (2016)](https://doi.org/10.1109/TBME.2016.2586891) describe the human musculoskeletal model and the walking trial. The [authors’ manuscript](https://nmbl.stanford.edu/wp-content/uploads/Rajagopal2016.pdf) documents the acquisition in the appendix and gives muscle abbreviations in Supplemental Table I. The participants in the running and walking portions of the paper were different. Only the walking example enters this package.

The [upstream model notes](https://github.com/opensim-org/opensim-core/blob/7e60ab548bd77562a78d1fdac1447a7bec64c17f/OpenSim/Examples/Moco/example3DWalking/README.txt) identify the scaled model and changes from [Lai et al. (2017)](https://doi.org/10.1007/s10439-017-1920-7) and [Uhlrich et al. (2022)](https://doi.org/10.1038/s41598-022-13386-9). The fitted model, original observations and inverse dynamics results are distributed together. See [Seth et al. (2018)](https://doi.org/10.1371/journal.pcbi.1006223) for OpenSim and [Dembia et al. (2020)](https://doi.org/10.1371/journal.pcbi.1008493) for Moco. The builder does forward kinematics and evaluates model geometry. It does not solve a new optimal-control problem or recalculate the published inverse dynamics.

| Signal | Source and method | Interpretation |
|---|---|---|
| 41 marker tracks | `markers_walk.trc`, optical capture at 100 Hz, mm converted to metres | Observations on the moving subject. Skin markers and anatomical joint centres can move relative to one another. |
| 6 force and 6 torque components | `grf_walk.mot`, measured force-plate data sampled at 2000 Hz, processed upstream | Three components per side for each quantity. `grf_walk.xml` expresses loads and application points in ground coordinates. The three torque components are external ground torques. |
| 10 surface EMG channels | `electromyography.sto`, 2000 Hz, filtered and normalized upstream | Each channel has its own peak reference in the full recording. Values in this excerpt can have a maximum below one and small undershoots below zero. Muscle force and activation are unavailable. |
| 26 angles and 3 translations | `coordinates.sto`, 1000 Hz table of fitted poses after inverse kinematics and residual reduction | Radians converted to degrees for plots. Translations in metres. The 1000 Hz table is fitted motion. Optical tracking was 100 Hz. |
| 23 joint moments and 6 pelvic residuals | `id_walk.sto`, 1000 Hz inverse dynamics table | Signed net generalized moments follow the source coordinate axes. Pelvic residuals represent model imbalance. Neither quantity is a measured joint contact force. |
| 80 lengths and 72 signed moment arms | `subject_walk_scaled.osim`, calculated with OpenSim 4.6 at the displayed poses | Model estimates of lower-limb musculotendon geometry. There is no inference of muscle recruitment, tension or individual tissue stress. |

The [reference Python example](https://github.com/opensim-org/opensim-core/blob/7e60ab548bd77562a78d1fdac1447a7bec64c17f/Bindings/Python/examples/Moco/example3DWalking/exampleMocoInverse.py) selects the interval from 0.48 through 1.61 s. We keep both endpoints and every intervening marker sample. Every tenth sample in the 1000 Hz tables and every twentieth sample in the 2000 Hz tables is aligned at the same timestamp, for 114 frames at 100 Hz. This is sampling for display. No interpolation, extra filtering, contact detection, phase normalization or joining of different strides is applied. A playback loop jumps back to its starting position. The paper reports incomplete force-plate coverage for a right-heel-strike to right-heel-strike cycle. This excerpt retains the supplied chronology.

A centre of pressure is undefined at zero normal load. In those samples the output stores a null point in place of the out-of-contact coordinates present in the upstream table. Values at very low positive loads can be unstable. A drawing threshold on arrows must not be interpreted as a measured contact event.

## Kinematics and model limits

The OpenSim world frame is right-handed, in metres. +X follows progression, +Y points up and +Z points to the subject’s right. Each timestamp carries a ground transform for all 22 bodies, including the pelvis. A transform stores XYZ translation followed by quaternion XYZW. Apply each transform once to its named GLB root. The body's geometry children already contain scale factors. Do not apply anatomical parenting a second time.

A joint position is the origin of the joint's child-side frame in ground. The model includes translation at the knees and patellofemoral joints, so the parent and child origins can differ. The head, trunk and spine share one body. Hands and fingers are rigid. Wrist, subtalar and metatarsophalangeal joints are welded. These constraints limit what the motion can show. The centre of mass is calculated by OpenSim using model masses and locations, which the catalogue exposes for independent checking.

The scaled model references 81 filenames. The [same pinned OpenSim release](https://github.com/opensim-org/opensim-core/tree/7e60ab548bd77562a78d1fdac1447a7bec64c17f/Bindings/Java/Matlab/OpenSenseExample/Geometry) supplies the matching generic visual geometry in its OpenSense example. Only those geometry files enter the build. No OpenSense motion or second subject is imported. These are display surfaces. They are unsuitable for measuring bone shape, thickness or contact.

The converter uses all 30,999 VTP vertices. It applies each XML scale in the corresponding local body frame and normalizes normals after inverse-transpose scaling. It triangulates 52,997 source polygons into 61,283 faces by minimizing triangle area sum while preserving the original polygon boundary. No vertex decimation, hole filling or smoothing of positions is applied. On 511 triangles the geometric normal and the sum of supplied vertex normals point into opposite hemispheres. The material is double-sided and the main viewer can light both sides. The catalogue retains per-mesh counts for inspection.

The independent marker comparison uses all 4,674 matched marker positions. The pooled root-mean-square distance between an observed marker and the corresponding fitted model site is **30.75 mm**. The largest discrepancy is **87.08 mm**. The fitted pose and scaled visual skeleton should be treated as estimates. This comparison is descriptive. Several sources of error may contribute and the package cannot attribute them individually.

The 80 polylines use [OpenSim's display path convention](https://github.com/opensim-org/opensim-core/blob/7e60ab548bd77562a78d1fdac1447a7bec64c17f/OpenSim/Simulation/Model/GeometryPath.cpp), transforming active path points and wrapping samples to ground. Point counts can change between poses. They describe geometric paths, with no muscle belly width, fascicle motion or shortening inferred from EMG. The length traces use OpenSim's own musculotendon lengths, distinct from straight-line sums over display points. The largest observed difference between those two calculations was **6.93 mm**.

## Moment arms

Following [Sherman, Seth and Delp (2013)](https://doi.org/10.1115/DETC2013-13633), we use OpenSim’s effective signed moment arm for a specified muscle and coordinate. A positive value means tensile force contributes positive torque in that coordinate. A negative value contributes negative torque. For example, right soleus and right tibialis anterior have opposite signs about the modeled ankle coordinate. Their displayed moment arms are lengths in mm.

For each candidate and each sampled pose, the builder checks OpenSim's `computeMomentArm` against a central approximation to the negative partial derivative of path length. The coordinate is perturbed in **radians** while all other independent coordinates stay fixed. Both patellar couplers remain satisfied. Separate model states keep the perturbations out of the distributed motion.

```text
check(q, h) = [length(q − h) − length(q + h)] / (2 h)
h = 0.0001 and 0.00005 radians
```

This derivative checks geometric consistency for the selected paths. It is independent of walking speed and is different from the rate of change of length over time. The build uses 0.1 mm as a numerical screening tolerance. No clinical accuracy is implied. Of 41 candidate muscle–coordinate pairs considered bilaterally, 36 passed both step sizes at every sampled pose on both sides. The largest absolute discrepancy retained across the 72 published traces was 0.091 mm. Each trace includes the worst-case sample, step and two perturbed lengths so an offline test can recheck its sign and error.

| Pair omitted on both sides | Largest discrepancy in mm |
|---|---:|
| Lateral gastrocnemius and ankle angle | 11.538 |
| Lateral gastrocnemius and knee angle | 14.816 |
| Adductor longus and hip flexion | 0.166 |
| Adductor longus and hip adduction | 0.185 |
| Adductor brevis and hip adduction | 0.282 |

These discrepancies remain unresolved. The affected musculotendon paths and lengths are present as model outputs. Their exclusion here applies to moment-arm traces only. The package does not estimate individual muscle tension from the net joint moment.

## Source discrepancies

- The `coordinates.sto` header reports 40 columns. Both row contents and the column-name line provide 32 including time. Two columns ending in `_beta` numerically equal the corresponding knee angles in degrees, although the header states `inDegrees=no`. We read the 29 independent coordinates and use the model's explicit 1:1 patellofemoral couplers. We exclude the two dependent input columns and their two auxiliary generalized forces.
- The README describes welded toe joints. The supplied model contains two toe pin joints with no input trajectories. The upstream Python workflow explicitly welds these joints. The build follows that operation and makes no independent toe-motion estimate.
- The README mentions `marker_trajectories.trc`. The file in this revision is `markers_walk.trc`. The EMG file has no side labels, and `vastus_medius` differs from the paper’s anatomical wording. Exact channel identifiers are retained. No automatic assignment of these signals to a specific modeled muscle or side is made.

## Reproduction, attribution and reuse

The authoritative input revision is [opensim-core 7e60ab5](https://github.com/opensim-org/opensim-core/tree/7e60ab548bd77562a78d1fdac1447a7bec64c17f), distributed under [Apache 2.0](../data/gait/LICENSE.txt) with its [NOTICE](../data/gait/NOTICE). Credit Stanford University and the Authors and the model contributors named above. Both notices are copied unchanged. The trial JSON and GLB are modified example outputs. This package uses no separately downloaded SimTK models, running data, photographs or patient images.

Run from the repository root. The [builder](../pipeline/build-gait.py) includes its OpenSim and NumPy dependency pins. It needs a supported Python 3.12 installation, curl and network access on the first run. The original files remain under `pipeline/.cache/gait/`. The [test](../tests/check-gait.mjs) uses only Node.js.

```sh
uv run --python 3.12 pipeline/build-gait.py
node tests/check-gait.mjs
```

The catalogue records 93 input paths with SHA-256 and byte size. Append each path to `inputBase` to recover the exact input. The geometry list is verified against its own pinned digest. The catalogue also records both output hashes, the OpenSim version, units, transformations and numerical caveats. The offline test decodes the geometry, checks joint anchors, independently transforms both endpoints of all 80 paths, recomputes the centre of mass and marker discrepancy, and verifies source values at three timestamps.

To retrieve a signal, resolve its index in `catalog.traces`, then read that index from each `frame.values`. Keys include `knee_angle_r`, `knee_angle_r_moment`, `ground_force_r_vy`, `soleus`, `soleus_r_length` and `soleus_r__ankle_angle_r_arm`. The same indexing rule applies to `bodies`, `joints`, `markers` and `muscles`. Use absolute source seconds in `frame.time` when comparing channels.
