# Starter projects

`atlas_create` copies one of these folders together with `shared/`, the models named in `template.json`, their credits and three.js. The result runs with `node serve.mjs` and is tested with `node --test`.

| Folder | Project |
|---|---|
| `game/` | Put nine photographed organs back into a rib cage |
| `procedure/` | Plan a needle path through a labelled torso CT |
| `viewer/` | Show any ids, play recorded movement with its values, switch parts off |
| `shared/` | Local server, 3D stage and styles for all |

The template code is under the Apache 2.0 license. Each project gets `NOTICE` and `licenses/human-atlas.txt`, and its page says "Made with Human Atlas". Keep all three when you change it. Models keep the license in their `CREDITS.md`.

To add a template, create a folder with `template.json`, `index.html`, a file with the rules but no graphics, and a test. It then appears in `atlas_create`.
