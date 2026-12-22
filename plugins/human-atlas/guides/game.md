# Build a game

Use this for quizzes, puzzles, walking characters, AR and VR.

## Fastest start

`atlas_create` with template `game` writes a working organ puzzle: page, rules, models, credits and a test. Change `game.mjs` for the rules and `main.mjs` for the screen. For another kind of game, template `viewer` gives a page with the ids you choose, movement included.

## Pick one body

Parts fit together only when `frame.id` is the same. Every other pair is another person.

| You need | Frame | Example ids |
|---|---|---|
| Torso organs with photographed tissue color | `sio` | `organ:sio-liver`, `organ:sio-heart-and-pericardium`, `organ:sio-set-ribs` |
| Reference organs from head to foot, light to load | `hra-female`, `hra-male` | `body:female:VH_F_heart`, `body:male:VH_M_kidney` |
| A torso with a scan behind it | `ct-atlas` | `organ:ct-atlas` |
| A walking, running or squatting skeleton | `gait`, `running`, `squat` | `organ:gait`, `organ:running`, `organ:squat` |
| A beating heart, breathing lungs | `beat`, `ct-breath` | `organ:beat`, `organ:ct-breath` |

Use `atlas_assets` with a query for more. The open library has no skull and no full skeleton in one frame. Two share-alike bodies have them, see the last section.

## Export

```
atlas_export { ids: ["organ:sio-liver", "organ:sio-stomach"], out: "/absolute/path/assets/organs", triangles: 40000 }
```

- `triangles` is the limit for the whole export. Read `shiftMm` in `atlas.json`. It says how far each reduced surface moved. A note names parts that lost thin branches.
- Each node is named after its part. `extras.atlasId` holds the id, so a click can call `atlas_get`.
- GLB files are plain. No Draco, no extension. Positions are metres, Y up, front towards +Z.
- Names, ids and sizes are in `atlas.json`. Read them from there. Do not copy them into code.

## Engines

- **three.js**: `GLTFLoader` alone is enough.
- **Godot 4**: put the GLB in the project folder. glTF 2.0 is the format its manual recommends.
- **Unity**: install `com.unity.cloud.gltfast`. Unity is left-handed, so check left and right after import with a kidney.
- **Unreal, Blender**: import the GLB, then check the height of one part against `max` minus `min` in `atlas.json`.

## Movement

A movement exports as one GLB with one animation clip and one node per bone. The poses are the recorded samples. Moving organs have phases. Pass `everyPhase: true` and switch between the files. Do not blend them, because that invents shapes nobody recorded.

## Keep it honest

- One body is one person. Write "in this person", not "in humans".
- Photographed color shows frozen tissue. Living tissue looks different.
- If your game asks questions, take answers from `atlas_get` and show the source. Never write a wrong answer that the atlas does not contradict.
- Put "Made with Human Atlas" with its link and the text of `CREDITS.md` on a credits screen.

## Share-alike parts

Ids that start with `body:bp3d:`, `z:` or `part:` are under CC BY-SA. They need `shareAlike: true`. Changed copies you publish keep that license. Keep them in their own files, apart from the other models.
