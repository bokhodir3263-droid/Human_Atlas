# Regional anatomy

This directory is the editable source of Human Atlas's separate regional viewer. It is a modified copy of [Live Anatomy Atlas by Musi](https://github.com/musi27/live-anatomy-atlas/tree/a2b1f79ad94269ce78f7b10a36501644f874216e), commit `a2b1f79ad94269ce78f7b10a36501644f874216e`. Its code, study data, interactive maps and quizzes remain [GPL-3.0-or-later](LICENSE) and are distributed without warranty. The upstream README and credit notice are preserved in `UPSTREAM.md` and `LICENSES/CREDITS.md`. They describe the original distribution, including assets excluded here.

## Modifications by Human Atlas on 2026-12-19

- The app, scene, layer browser, study panels, links, camera, styles, URL handling, graph queries, quiz list and build settings were changed. This version uses the host's local Draco decoder, on-demand rendering, individual left/right picking, visibility presets, cross-specimen links, checked pairs, expanded share links, source download and a same-origin integration with Human Atlas.
- The generated manifest and study records omit the kidney model and excluded ear structures. A spurious motor relationship between gluteus maximus and the sciatic nerve was removed. The correct inferior gluteal nerve is described without a surrogate mesh. Clinical notes, quizzes and lesion illustrations remain educational drafts.
- Model authors include Kousaku Okubo and Gauthier Kervyn. [Z-Anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy/tree/4a317a3b751835be3f4dcbc5550d3b7cd2cb8e97) is credited under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) for the retained 2026 geometry. BodyParts3D © The Database Center for Life Science (DBCLS). Reference contributions include Brainder and White matter from the University of Washington, and Cranial Nerves and Foramina from CAHID, University of Dundee (CC BY 4.0). See the [licensing and credit document](https://docs.google.com/document/d/1peWW_7IiVgTTAwcI_auv38YSJ6qGWRuTMxzzhkRpXIk/edit). The filtered meshes stay under CC BY-SA 4.0. Musi triangulated, decimated and compressed them for web use. Human Atlas removed 16 restricted or ambiguous objects and two unreliable helper curves. This adaptation is independent of the authors and institutions.

## Modifications by Human Atlas on 2026-12-22

- The colours, type sizes, corners and controls now follow the Human Atlas design, including its two dark themes. The viewer reads the theme name from the page around it. Capital labels became sentence case, and text below 12 px was enlarged. No anatomy, study text, quiz or link changed.

## Build

Run `npm ci --ignore-scripts` and `npm run build` in this directory. Copy `dist/index.html`, `dist/index.css` and `dist/viewer.js` one level up, keeping `source/` intact. In the Human Atlas repository, `python3 pipeline/build-regional.py` performs the build and packages editable source and notices. View the standalone build at `/app/vendor/regional/`. Serve the repository at its root so `data/body/z-anatomy/` and `app/vendor/three/draco/` resolve. The main site needs no build to run.

To regenerate the separate model and draft data, run `python3 pipeline/import-regional.py` at the repository root before building. The package includes a copy of that importer under `reproduction/`. It uses a checksum-pinned upstream archive. Download the originals only for reproduction, respecting upstream restrictions. Do not serve its unfiltered assets. The 3D model is a separate work from the GPL viewer.

