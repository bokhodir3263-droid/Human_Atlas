# app/

The atlas itself. Static files, no build step, no server code.

| Path | What |
|---|---|
| `index.html` | Static entry point, header and side panels |
| `vendor/regional/` | Separate GPL viewer and corresponding source. See [build notes](vendor/regional/source/README.md). |
| `js/site-map.mjs` | The one list of six sections and 37 pages. Menus, page titles, search filters and pins are drawn from it. [Reasons](../research/navigation.md) |
| `js/explore-data.mjs`, `js/explore.js`, `css/explore.css` | One page per organ with five parts. The list of views, then the page itself. `explore-load.js` reads the recordings, `slice.js` and `stage3d.js` draw the cut and the model, `case-view.js`, `live-volume.js`, `rhythm.js`, `walk-signals.js`, `ear-gallery.js` and `practise.js` are the kinds of view, `reviews.js` shows who checked it. [Sources and limits](../research/organ-pages.md) |
| `js/navigation.js`, `css/navigation.css` | Section bar, page bar, pinned pages, saved views and keyboard help |
| `js/organ-layout.js` | Tree width and focus |
| `js/language.js`, `lang/uz.txt` | English and Uzbek. Replaces the English text on its way to the screen. [How to translate](../CONTRIBUTING.md#translate) |
| `js/steady-fetch.mjs` | Repeats a request after a dropped connection |
| `css/tokens.css`, `css/base.css` | Colours, text sizes, corners and shadows of the three themes, then shared controls and panels |
| `css/pages.css`, `css/reference.css`, `css/motion.css`, `css/dissection.css` | Layout of the single pages |
| `js/sections.js`, `css/sections.css` | Linked Visible Human CT reader. Reduced orthogonal grids and lossless axial slabs |
| `js/atlas-tree.js`, `js/organ-index.mjs` | Source hierarchy, branch selection, visibility and history |
| `js/organ.js`, `js/organ-scene.js`, `js/valve-flow.js` | Isolated geometry, camera, cut, phase switching and simulated traces |
| `js/viewer-bridge.js` | Optional paired local agent session |
| `css/organ.css` | Start page, tree and organ viewer |
| `js/main.js` | Routing, body panel, search, journey (steps and evidence labels from `catalog/journey.json`), sources |
| `js/body.js` | 3D body: loading, GPU picking, ghost / hide / isolate, pull apart, camera flights |
| `js/scan.js` | Measured scans: list, three slices with sliders, crosshair and a calibrated scale bar |
| `js/scan-volume.js`, `js/scan-views.mjs` | 3D cut of a whole organ and its opening views |
| `js/scan-decode.js` | Worker that loads and unpacks a scan and finds loose pieces |
| `js/shoulder.js` | Recorded shoulder bones, bone distances and the 20-participant comparison |
| `js/tissue.js` | 2D tissue illustrations: inline SVG, cell type legend, pan and zoom, marker list for kidney cell types |
| `js/molecule.js` | Molecules with 3Dmol.js, bundled RCSB entries, atom picking and pairwise distances |
| `js/studio.js` | All views, scene controls, settings, context links and layouts |
| `js/field.js` | Annotated CT, MRI, electron microscopy, tissue images, ECG and comparison |
| `js/surface.js`, `js/surface-worker.js`, `js/voxel-faces.mjs` | Interactive annotations built on demand from binary voxel faces |
| `js/guides.js` | Three journeys, practice questions, research records and local presentations |
| `js/ui.js` | Small DOM helpers |
| `vendor/` | three.js 0.170.0 and 3Dmol.js 2.5.5, copied unchanged. See `vendor/README.md` |

Rules

- Names, definitions and credits come from `../data/catalog/`. Guide captions summarize the linked records in [the evidence review](../research/atlas-implementation.md).
- Where the data has no label or definition, the UI says so. It never fills the gap.
- Anything that moves parts away from their true place (pull apart) or stops drawing them (cut open) shows a badge saying so.
- Directions such as left, front or up are named only where a source gives them. The cut plane and the scan slices are labelled by the file's own axes.
- Every control works from the keyboard and shows its focus; people who ask their system for reduced motion get instant camera moves.
- No CDN. Everything the app runs is in `vendor/`. All ten current PDB files are local. A future unbundled entry will request RCSB.
- Open through a web server (`python3 -m http.server 8000` in the repo root, then `http://localhost:8000/`). `file://` does not work.

## Addresses

Add `?lang=uz` or `?lang=en` before the `#` to open a page in that language, for example `app/?lang=uz#/organ/beat`.

| Address | Opens |
|---|---|
| `#/body/<sex>` | Whole body: `male` or `female` (the two donors) or `bp3d` (the BodyParts3D body, whose hidden groups load when first shown) |
| `#/body/<sex>/<part>` | That part selected and isolated. `<part>` is the part's name in the model file. |
| `#/body/<sex>/<part>/@x,y,z,tx,ty,tz` | The same with an exact camera: position and target in metres. "Copy link to this view" writes it. |
| `#/tissue/<id>` | One tissue drawing |
| `#/tissue/<id>/<group>` | The drawing with one cell type or structure selected. `<group>` is the group name in the HRA table. |
| `#/scan/<id>` | One scan. Whole organs open cut in 3D (the lung in slices), kidney pieces as three slices |
| `#/scan/<id>/x,y,z/model,yaw,pitch,zoom,axis,cut,level` | 3D cut of a whole organ. Add `,all` to show loose pieces |
| `#/molecule/4HHB/4431` | Heme iron. Add a second slash and serial for a distance within this file. |
| `#/scan/kidney-s-20-28-whole/94,65,139/volume,30,100` | Zero-based voxel indices, projection angle in degrees and depth in percent. |
| `#/cell`, `#/molecule/<id>` | Cell libraries, one PDB entry |
| `#/radiology/ct/kidney_left`, `#/radiology/mr` | CT with chosen mask, central MRI excerpt |
| `#/microscope/em/er`, `#/microscope/islet` | Annotated HeLa field, published pancreatic granule figure |
| `#/microscope/kidney`, `#/microscope/pancreas`, `#/microscope/hbb` | HPA stains |
| `#/physiology`, `#/compare/pancreas/islet` | Recorded ECG, independent comparison |
| `#/learn/kidney`, `#/learn/pancreas`, `#/learn/blood` | Guided starting points |
| `#/research`, `#/present` | Source registry, presentation editor |

Direct addresses take precedence over settings. Anatomy and diagram selections add history entries. Each entry keeps the camera (body) or pan and zoom (tissue), so Back and Forward return to the same view. Not kept in an address: which systems are hidden or see-through, parts hidden by hand, the pull-apart slider, and the display mode of a molecule.

## Anatomy tree

Use [the full tree](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/regional/all) or select a root from the source menu. A row name highlights its group in context. Expand with a chevron or Right Arrow. Use the eye, target and split controls for visibility, isolation and separation. The tree filter retains ancestors. The global magnifier searches other references. Click Restore all or undo a change with Ctrl/Command + Z. On mobile the Tree button opens the controls as a sheet.

- `#/organ/regional/all?part=z%3Aorgans-thorax-heart` highlights the regional heart.
- `#/organ/female/VH_F_heart?spread=100` displays individual HRA parts.
- `#/organ/ct-heart?spread=100` separates the 24 CT model regions. `#/organ/ct-heart?flow=1` opens a separate simulated trace.
- `#/organ/beat?play=1` replays segmented phases. `#/organ/beat?phase=40&native=1` loads a single full-grid reconstruction.
- `#/organ/sio-stomach` and `#/organ/mitral-01-1` open independent references.
- `#/body/female/VH_F_heart/~75,z,50,` restores a Body view with 75% displacement and a central z cut.

Use Copy view for the full state. The hide parameter is a compact visibility mask scoped to an ordered list of part IDs. The selection label points to a projected bounding-box center. It can lie outside the tissue. See [provenance](../data/PROVENANCE.md#independent-specimen-references) and [agent access](../docs/agents.md#operate-the-anatomy-tree).

In the tree workspace, [organ-studies.js](js/organ-studies.js) manages photographed sections, moving studies and the linked ray diagram. [organ-player.js](js/organ-player.js) steps through recorded or computed samples. See [sources and limitations](../research/functional-atlas.md).

The Motion workspace uses `js/motion-records.mjs` for navigation, units and timeline conventions shared with the plugin. `motion-lab.js` coordinates the chart and scene. `gait.js`, `flow.js` and `voice.js` render individual recordings. Data loads when its study opens.

The [scan inspector](../research/scan-probe.md) links a 3D cut with the grid's other two views. Shared coordinate math lives in `js/scan-probe.mjs`. `js/scan-tools.js` handles keyboard, mouse, touch and distance controls. The [pupil player](../research/pupil.md) uses the recording clock.

Photographic dissection uses `js/dissection.js` for the gallery. Scene trees share the original specimen renderer, masks, layout and controls. [Registered views](../research/dissection.md) explain the three starting modes.
