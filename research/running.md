# Running with the OpenSim example

At **0.972 s** on the source clock, the right vertical ground reaction reaches **1,977.16 N**. The fitted right knee angle is **−44.01°**. By **1.325 s**, the supplied right ground load is zero and the knee reaches **−114.05°**. The model uses negative knee angles during flexion. The [squat](squat.md) and [walk](gait.md) use a different convention. Compare the motion first and check the coordinate signs before comparing curves.

These numbers describe one example. The plots cannot establish running norms, joint contact pressure, tissue strain or injury risk.

## Evidence and uncertainty

The [OpenSim running resources](https://github.com/opensim-org/opensim-core/tree/7e60ab548bd77562a78d1fdac1447a7bec64c17f/Applications/CMC/tests/resources) include a model, a fitted motion table and bilateral external loads. The [setup file](https://github.com/opensim-org/opensim-core/blob/7e60ab548bd77562a78d1fdac1447a7bec64c17f/Applications/CMC/tests/resources/runningModel_Setup_CMC_test.xml) names all three inputs. The Computed Muscle Control test itself runs from 0.862 to 0.950 s. The atlas uses the available **input** poses through 1.545 s. It includes no CMC predictions.

The model credits [Hamner, Seth and Delp (2010)](https://doi.org/10.1016/j.jbiomech.2010.06.025). Their [methods on page 2](https://nmbl.stanford.edu/publications/pdf/Hamner2010.pdf#page=2) describe a runner of 65.9 kg. The distributed model's body masses sum to 72.84 kg. The example lacks a participant identifier that establishes a link to that individual. We report only the example's model mass. The runner's identity, speed, original capture frequency and correspondence with the paper remain unresolved. The 1 ms spacing describes the tables.

| File | What enters the atlas | Limit |
|---|---|---|
| `runningModel_Kinematics_q.sto` | All 684 rows, 0.862–1.545 s. 26 angles in degrees and 3 translations in metres. | Fitted model coordinates. Eight additional columns correspond to locked joints. |
| `runningModel_GRF_data.mot` and `runningModel_GRF.xml` | All three components of force, application point and ground torque per foot at the 684 exact matching times. | Supplied processed loads. The source has 691 rows. Two earlier and five later rows fall outside the fitted trajectory. |
| `runningModel_CMC_test.osim` | 20 body transforms, 20 child-side joint origins, centre of mass, 92 musculotendon paths and lengths, 82 signed moment arms. | Evaluated from the model. The example inputs provide no joint moment, EMG, optical marker or muscle activation observations here. |

The [external load mapping](https://github.com/opensim-org/opensim-core/blob/7e60ab548bd77562a78d1fdac1447a7bec64c17f/Applications/CMC/tests/resources/runningModel_GRF.xml) assigns right and left loads to the corresponding foot in ground coordinates. The catalogue records the original column for each plotted quantity. A zero vertical force has no centre of pressure. Those coordinates become null. Small positive loads can give unreliable application points. No contact timing or force threshold is inferred.

## What moves

The model has 37 coordinates. The wrists, subtalar joints and toe joints account for eight locked coordinates. The remaining 29 determine the trajectory. The head and trunk rotate together. Arm movements are present, with muscle geometry confined to the lower limbs and trunk. The six trunk paths represent left and right erector spinae, internal oblique and external oblique. Individual actuators can represent different portions of one muscle.

The [OpenSim model documentation](https://opensimconfluence.atlassian.net/wiki/spaces/OpenSim/pages/53086215/Gait%2B2392%2Band%2B2354%2BModels) explains the underlying knee simplification. It omits the patellae. Four quadriceps paths per side have moving tibial insertion points. Each frame contains the actual moving endpoint. Those eight catalogue entries therefore have a null rigid insertion offset. The muscle labels preserve the model identifiers. See the lower-limb abbreviation table in [Lohmeijer (2025)](https://repository.tudelft.nl/file/File_e141f6a8-2a26-45a8-ab12-1f4300ab30ca?preview=1#page=8) and the trunk muscle groups in [Klemetti et al. (2014)](https://steelelab.me.uw.edu/wp-content/uploads/2015/06/2014_Klementi_JoB.pdf#page=2).

OpenSim 4.6 evaluates the trial in its own right-handed ground frame. Positions use metres, +Y is up and +Z is the subject's right. The independent GLB roots take `[x,y,z,qx,qy,qz,qw]` transforms. Their mesh vertices already contain the runner model's scale. No walking subject scales or positions are used.

### Display geometry

[OpenSim's Apache-licensed OpenSense example](https://github.com/opensim-org/opensim-core/tree/7e60ab548bd77562a78d1fdac1447a7bec64c17f/Bindings/Java/Matlab/OpenSenseExample/Geometry) supplies the visual meshes. Of the model's 79 requested files, 72 have matching filenames. Five legacy names refer to the same unordered vertex triples as named files in this set.

| Legacy name | Display file |
|---|---|
| `pelvis.vtp` | `r_pelvis.vtp` |
| `foot.vtp` | `r_foot.vtp` |
| `bofoot.vtp` | `r_bofoot.vtp` |
| `fibula_r.vtp` | `r_fibula.vtp` |
| `fibula_l.vtp` | `l_fibula.vtp` |

We checked the [historical names](https://github.com/opensim-org/opensim-models/tree/d9b05d470b1a481c222372c85b75772faf8f7792/Geometry) by sorting the unscaled XYZ triples lexicographically, preserving multiplicities and hashing their little-endian float64 representation. The catalogue retains both names and the comparison hashes. This tests vertices only. All positions, polygons and normals in the GLB come from the licensed OpenSim core set. No files from the comparison repository are redistributed.

**Two surfaces are missing.** The requested `talus_rv.vtp` and `talus_lv.vtp` each contain 460 vertices. The alternative files in the licensed set each have 99 different vertices. The model retains moving talus frames and the viewer leaves the two surfaces absent. A glTF validator may report two informational empty nodes.

The 77 included meshes retain 30,657 vertices. The converter triangulates 52,449 polygons into 60,615 triangles, using the minimum area sum for each boundary. It applies inverse-transpose scaling to normals. On 519 triangles the face normal and summed supplied vertex normals point into opposite hemispheres. The double-sided material preserves the original geometry. A generic visual mesh cannot resolve individual bone shape or cartilage.

## Muscle geometry checks

The 215 plotted series include 92 model lengths and 82 signed moment arms. The path renderer follows [OpenSim's active geometry](https://github.com/opensim-org/opensim-core/blob/7e60ab548bd77562a78d1fdac1447a7bec64c17f/OpenSim/Simulation/Model/GeometryPath.cpp) at each pose. The number of points can change when an intermediate point becomes active. The maximum difference between a rendered polyline and its model length was 0.0019 mm.

A positive moment arm gives a positive generalized torque for unit tension in the selected coordinate. See [Sherman, Seth and Delp (2013)](https://doi.org/10.1115/DETC2013-13633). The builder checks OpenSim's result at each sample against the negative central derivative of path length with respect to angle, with steps of 0.0001 and 0.00005 radians. If the largest difference on either side exceeds 0.1 mm, both sides of the pair are omitted. A change in active path points can make derivatives unstable. The screen concerns numerical consistency only.

Of 44 bilateral pairs, 41 passed. Three failed at the knee, involving the medial and lateral gastrocnemius and semitendinosus. The [catalogue](../data/catalog/running.json) records the discrepancies, the included series' worst samples and the perturbed lengths. A numerical discrepancy from the derivative check is not an anatomical measurement.

## Reproduce and verify

Run `uv run pipeline/build-running.py` and then `node tests/check-running.mjs`. The first run downloads pinned files and verifies their SHA-256 digests. The Node check is offline. It checks all transforms, joint anchors, rigid muscle endpoints, centre-of-mass positions, source time matches, signal ranges, GLB indices and stored derivative comparisons. A clean build reproduced the distributed outputs byte-for-byte on the build host.

Credit Stanford University and the Authors, [OpenSim](https://doi.org/10.1371/journal.pcbi.1006223), Hamner, Seth and Delp. Preserve the [Apache 2.0 license](../data/running/LICENSE.txt), [notice](../data/running/NOTICE), source links and transformation record.
