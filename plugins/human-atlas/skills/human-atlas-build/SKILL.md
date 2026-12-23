---
name: human-atlas-build
description: Build something with real human anatomy, such as an anatomy game, quiz, organ puzzle, AR or VR scene, surgery or needle simulation, biomechanics or robot model, 3D print, medical imaging exercise, teaching page or data analysis. Gives openly licensed 3D models, labelled CT and MRI scans and recorded movement with units, axes, limits and ready credits. Use when a project needs anatomical models or scans, not for a plain anatomy question. Requires the bundled Human Atlas MCP server or Node.js 18+.
---

# Build with Human Atlas

1. Call `atlas_guide` with the closest task: `game`, `procedure`, `physics`, `print`, `imaging`, `web`, `lesson` or `data`. Follow it. It names ids, commands and limits.
2. For anything on a web page, call `atlas_create` first and change the working project it writes. `game` and `procedure` are complete examples. `viewer` takes the ids you choose, plays recorded movement and shows its values. Give an absolute output folder that does not exist yet.
3. Otherwise find models with `atlas_assets` and take them with `atlas_export`. Read `notes` in the reply and tell the person what they say.
4. Run the project. Run its test with `node --test`. Look at it before you call it done.

## Rules that decide if the result is right

- **One frame, one person.** Combine parts only when `frame.id` is equal. Never move or scale parts of different people to make them fit.
- **Units.** GLB is metres, Y up, front to +Z. Scan coordinates are millimetres on the same axes. STL and OBJ take `units` and `up`. NRRD is left, posterior, superior.
- **Reduced meshes.** Tell the person when a note says that thin branches were lost. Raise `triangles` if they matter.
- **Nothing invented.** The atlas has no tissue force, stiffness, density, bleeding or technique rules. If the project needs one, name a source or label it as a made-up game value on the screen and in the code.
- **Unnamed is not empty.** `unlabelled` tissue in `atlas_path` can hold nerves and small vessels. Say so wherever a score depends on it.
- **Credits.** Show "Made with Human Atlas" with its link, and the text of each `CREDITS.md`, where users can see it. Keep `NOTICE` and the files in `licenses/`.
- **Share-alike.** `atlas_export` refuses these sources until `shareAlike` is true. Ask the person before you set it. Changed copies they publish must keep that license.
- **Purpose.** Any harmless use, commercial or not. Not diagnosis, treatment or planning for a real patient. Keep that warning in the product.

Without the tools, run `node <plugin>/cli.mjs guide game` and the other commands by the same names.
