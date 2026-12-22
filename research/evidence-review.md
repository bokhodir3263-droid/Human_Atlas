# What the foot demo establishes

Checked 19 December 2026. AI-assisted review of the public implementation, published human evidence and the local atlas. For educational use. No independent clinician has signed off on these assessments.

The [linked announcement](https://x.com/azakhary/status/2133998121222836352) describes the foot features of Humanoit 1.1. Two questions matter for an anatomy atlas. Which anatomical features have been observed in humans? What has been established about the specific digital reconstruction?

| Question | Finding | Evidence and limit |
|---|---|---|
| Are separate muscle layers in the sole supported? | Yes | [Human plantar ultrasound anatomy](https://pmc.ncbi.nlm.nih.gov/articles/PMC10508328/) describes the position and relationships of the intrinsic muscles. This is anatomical support for the layer concept. It cannot validate a mesh vertex by vertex. |
| Does the heel pad deform during walking? | Measured | [Dynamic imaging and force measurements](https://pubmed.ncbi.nlm.nih.gov/24504425/) in 16 barefoot adults support a load-dependent response. This does not establish the material parameters of a particular rendering. |
| Are its visual tendon changes measured forces? | No | [The implementation](https://github.com/azakhary/humanoit/blob/29ef3b4d429ff6211194d36fe369158e784d0e1c/src/extremities/foot-anatomy.js) derives a visual cue from path changes. The [response controls](https://github.com/azakhary/humanoit/blob/29ef3b4d429ff6211194d36fe369158e784d0e1c/src/extremities/foot-response.js) include adjustable softness and spring behavior. This distinction concerns interpretation. It does not allege that the author claimed to measure force. |
| Can the public materials establish a complete, validated reconstruction? | Unresolved | The [package guide](https://github.com/azakhary/humanoit/blob/29ef3b4d429ff6211194d36fe369158e784d0e1c/docs/packages.md#footsie-2) identifies private study inputs. Independent evaluation would require the exact release, tissue inventory, reference surfaces and comparison data. No private material was imported. |
| Does a nerve table prove every motor branch? | Unresolved for some entries | [The HuBMAP crosswalk](https://doi.org/10.48539/HBM493.TBMS.423) records group relationships. Compare [the human electrophysiology study](https://pubmed.ncbi.nlm.nih.gov/15108336/) with [the subsequent volume conduction interpretation](https://pubmed.ncbi.nlm.nih.gov/15768415/). The conflicting interpretation is visible at [record 304](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/reference/peripheral-nervous-system-organ-crosswalk/304). |

## How to read a label

A measurement describes a study or a displayed derivative of it. A reference is a source table, definition or deposited structural model. A model represents a geometry or annotation. A scientifically grounded illustration can convey anatomy while remaining an illustration. A corroborated finding identifies agreement on a narrow claim. Drafts need further review. Unresolved claims lack sufficient evidence or have conflicting interpretations. A correction describes a specific rejected inference and why it fails.

[Open the checks](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/reference/checks) or read the [claim register](evidence.json). The local [layer lab](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/lab/left-foot) uses independent Z-Anatomy surfaces. Each foot selection currently contains 128 entries, including the calcaneal tendon. A mesh can group multiple structures. The [CT view](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/sections/F/feet) opens a separate donor. There is no automatic spatial correspondence.

For another unresolved claim, identify the structure, side, subject group, method and claim first. Consult primary human measurements and relevant anatomical references. Preserve conflicts, negative findings and the population studied. If verification depends on private geometry, a missing source identifier or a human expert, document that boundary and the evidence still needed. Do not infer names, clinical meaning or individual anatomy from appearance.
