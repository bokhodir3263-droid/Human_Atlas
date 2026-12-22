# Following a point in 3D

The [walk](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/gait?metric=fit_R.Knee&frame=62), [run](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/running?metric=joint_ankle_r_y&frame=610) and [squat](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/squat?metric=com_y&frame=109) contain fitted positions for model joints and the mass center. Only the walking example also has observed marker tracks. No study adds a new donor to the anatomical models.

Select **Trace motion** to draw the last half-second of the selected point. With a joint angle selected, the path follows that model joint. A signal with no associated site uses the mass center. Choose **Joint sites** or **Markers** and click a point to select its signal. The signal picker also offers typed search. The chart and CSV span the entire observation. On replay each path starts anew at the first sample.

## Where the points come from

| Study | Ground-frame samples | Additional signals |
|---|---|---|
| [Walking](gait.md) | 114 frames at 100 Hz, 22 joint sites, a mass center, 41 observed markers | 69 model components, 123 observed marker components and 41 marker differences |
| [Running](running.md) | 684 fitted poses in the 1,000 Hz export, 20 joint sites and a mass center | 63 model components |
| [Squat](squat.md) | 151 poses in the 100 Hz export, 22 joint sites and a mass center | 69 model components |

Each point has three coordinates in meters. Ground is the individual OpenSim model's reference frame. The paths use its original axes. Even if the camera follows the pelvis, earlier samples retain their ground coordinates. The line connects adjacent samples for visibility. No missing poses are reconstructed. In particular, the 1,000 Hz export does not establish the source camera frequency.

The joint site is the origin of the child-side joint frame, which can differ from its parent-side origin. Welded joints can have a moving origin relative to ground despite having no independent angular degree of freedom. The center of mass reflects the model's inertial parameters and fitted motion. It is distinct from the center of pressure.

## What the two walking paths mean

In the [pinned walking example](https://github.com/opensim-org/opensim-core/tree/7e60ab548bd77562a78d1fdac1447a7bec64c17f/OpenSim/Examples/Moco/example3DWalking), the green point is an optical marker from `markers_walk.trc`. The gold point is its corresponding model site. The application transforms the body-local marker offset with the rotation and translation of its parent body at each fitted pose. It reports the Euclidean separation of those two positions in millimeters. This follows the [OpenSim marker error definition](https://opensimconfluence.atlassian.net/wiki/spaces/OpenSim/pages/53090047/How+Inverse+Kinematics+Works). The model trajectory has also undergone residual reduction, so the atlas recomputes this difference at the exported poses.

At source time 1.10 s, frame 62, the R.Knee marker is 26.03 mm from its fitted site. The root mean square across all 4,674 pairs is 30.75 mm. These are descriptive distances for one example. Marker placement, soft tissue motion and fitting contribute to disagreement. A skin marker does not measure the true joint center. The values cannot identify the cause of a mismatch, estimate joint contact load, or validate a clinical assessment.

The original 626 signals in the three studies retain their indices. [The runtime](../app/js/motion-records.mjs) derives 365 more for the viewer and offline plugin. The [independent test](../tests/check-trajectory.mjs) verifies every added coordinate and recomputes every marker placement with a second rotation formula. [Paired tests](../tests/check-motion.mjs) check playback, the half-second window, frame zero, signal selection and exports.
