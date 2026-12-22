# Build an operation simulation

Use this for needle paths, access routes, scan navigation and surgical training prototypes.

## Fastest start

`atlas_create` with template `procedure` writes a needle exercise on a real torso CT: 109 labelled structures, a body surface, live depth and tissue, a CT slice and tests. `sim.mjs` holds the simulation without graphics.

For your own exercise, change the target and add a rule. `exercise.plan(entry, target)` in `sim.mjs` returns `crossed`, a list with `part`, `kind`, `fromMm` and `toMm` in the order of the needle, `namedBefore` with the titles in front of the target, and `reachesAtMm`, which is `null` for a miss. A rule such as "no rib and no lung" is one test on `namedBefore`. Put it in `sim.mjs` and test it there with one path that passes and one that fails.

## What the atlas can give you

| Question | Tool |
|---|---|
| What lies between the skin and this organ? | `atlas_path` with `id`, `from`, `to` |
| What is within 10 mm of the line? | `atlas_path`, field `nearby` |
| The scan as a grid | `atlas_export` with `format: "nrrd"` |
| The same structures as surfaces | `atlas_export` of `organ:ct-atlas` |
| The same for a brain | `organ:brain-mri`, 193 labels at 1 mm |

```
atlas_path { id: "organ:ct-atlas", from: "61,-20,-160", to: "organ:ct-atlas:ct-atlas-kidney-left" }
```

Points are millimetres. X points to the patient's left, Y up, Z to the front. GLB files use the same axes in metres. Divide by 1000 to go from one to the other. NRRD files use left, posterior, superior.

## Three kinds of tissue

`labelled` has a name in the source. `unlabelled` is tissue without a name. `air` is below −300 HU outside any label. Skin, fat, nerves and small vessels are unlabelled here. Show the player that a structure is unnamed. Never show "nothing here".

## What is missing

- **Forces.** No force, stiffness or cutting data is included. A resistance you can feel would be invented. If you add one, name the measurement you used and mark the rest as a game value.
- **Movement.** The scan is one moment. Breathing moves the liver and kidneys. `organ:ct-breath` shows that in the chest of another patient, so it cannot be laid over this one.
- **Correct technique.** The atlas has no rules for a safe approach. A score based on crossed structures is geometry. A clinician has to set and review clinical rules.

## Before you call it training

A simulator needs evidence that its scores mean something. Read [Cook and Hatala, 2016](https://doi.org/10.1186/s41077-016-0033-y) on how to collect it. The United States regulator lists software for medical education [among its examples of non-devices](https://www.fda.gov/medical-devices/device-software-functions-including-mobile-medical-applications/examples-mobile-apps-are-not-medical-devices). Planning a real patient's procedure is a different purpose with different rules. Do not present this data as fit for that.

## Next steps that stay sound

1. Add targets from `scan.parts`. Every label works.
2. Replace the straight line with your own path and pass each short segment to `tracePath` in `volume.mjs`.
3. Load your own labelled scan as NRRD and give it to `makeVolume`. Use only scans you may share, and remove names and dates first.
