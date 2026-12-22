# Physics and biomechanics

Use this for robots, crash and fall models, joint loads and soft bodies.

## Rigid bodies

```
atlas_export { ids: ["organ:sio-left-femur"], out: "/absolute/path/bones", format: "stl", units: "m", up: "z", triangles: 4000 }
```

- `atlas.json` lists `closed` and `volumeMl` for each part. Only a closed surface has a volume.
- [MuJoCo](https://mujoco.readthedocs.io/en/stable/XMLreference.html) reads binary STL and OBJ. It replaces a hollow or curved mesh by its [convex hull](https://mujoco.readthedocs.io/en/stable/modeling.html) for collisions. Split a pelvis or a rib cage into pieces before you use it.
- The files hold no mass. Mass needs a density, and the atlas has no density table with an open license. Choose a value from a source you can cite and write it down.

## Recorded movement

`organ:gait`, `organ:running`, `organ:squat` and five shoulder studies hold positions of each bone over time.

```
atlas_signals { id: "organ:gait" }
atlas_signals { id: "organ:gait", metric: "knee_angle_r" }
atlas_export { ids: ["organ:gait"], out: "/absolute/path/walk" }
```

- Match a pose and a value by frame number. The GLB starts at 0 s. Signals keep the clock of the source trial, so walking starts at 0.48 s.
- `atlas_create` with template `viewer` shows the movement and every recorded value side by side.
- Each signal names its unit and says if it was measured, fitted or simulated. Keep that word with the number.
- Walking, running and squatting fit a scaled generic skeleton to markers. The shoulder studies track the person's own bones with X-ray video.
- One participant per study. That is an example, not a normal range.

## Soft bodies

The surfaces have no inside mesh. A finite element solver needs volume elements. Make them with your own mesher from a closed surface, or from the labels in the NRRD export. In [SOFA](https://sofa-framework.github.io/doc/) OBJ and STL carry surfaces only. VTK and Gmsh files can carry tetrahedra.

Stiffness is not in the atlas. One [review](https://doi.org/10.18063/ijb.v9i1.632) lists liver values from 1.5 to 248 kPa, depending on the method. An example with people and method stated: ultrasound elastography of the spleen gave 16.6 ± 2.5 kPa in [59 healthy volunteers](https://doi.org/10.1007/s00261-016-0834-4). Cite the study, the method and the number of people for each value you use.
