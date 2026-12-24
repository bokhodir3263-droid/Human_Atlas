# tests/

| Script | Checks |
|---|---|
| `check-data.mjs` | Every file named in the catalogs exists with the recorded size and checksum; every body part has a parent; every tissue item has its SVG. Scan pieces match their box, size and checksum and carry donor, DOI and license. Every journey transition has a relationship label, basis, source, version and record, and every step exists in the catalogs. `research/coverage.md` matches the catalogs. It also prints each gap as its own count: parts with no label (all, and those with a shape), parts with no ontology id, ids with no bundled term record (by ontology), records with no definition text, and tissue mapping rows that match nothing in the drawing. Gaps are reported, not failed: they are gaps in the sources. Run with `node tests/check-data.mjs`. |
| `check-app.mjs` | Optional. Opens the app in headless Chrome and loads each level. `ATLAS_ONLY='<regex>'` runs only the checks whose name matches. Run `npm install` in `tests/`, serve the repo root, then `CHROME_PATH=<chrome binary> node tests/check-app.mjs http://localhost:8000/`. The molecule level is reported as "not checked" when RCSB PDB cannot be reached. |

Run `node tests/check-workspace.mjs` with Chrome and Playwright installed, while the app runs at http://localhost:8000/app/. To use a separate Playwright installation, set PLAYWRIGHT_PATH to its index.mjs. Optional SHOTS points to an existing directory. This smoke test blocks non-local requests, checks mobile search and the cell explorer, and exercises the real coordinate and projection views.

## Studio checks

Use `npm ci --prefix tests` for both browser drivers. Run `node tests/check-studio.mjs` with Chrome and the local server running. `GPU=1` draws on the graphics chip of a Mac, here and in `check-viewer.mjs`. Set `SHOTS` to an existing folder for visual inspection. The test denies external requests, checks All views, the other pages and all three learning paths, checks view widths including 320, 390, 1024 and 1380 pixels, and reports navigation geometry transfer and elapsed local startup time. `check-workspace.mjs` also covers the ten molecular coordinate sets and phone controls. `check-app.mjs` checks the original routes with Puppeteer.

`node tests/check-data.mjs` includes `check-field.mjs`, which validates the local field files, marker voxel counts, navigation model names and counts after compression, named atom serials, and voxel boundary volumes. The data checks use Node without browser packages.

Run `node tests/check-regional.mjs` with the repo server on localhost port 8000 to exercise synchronized sections, native CT values, projection, laterality, isolation, opacity, sharing, study panels and the link to an insulin atom. Set `SHOTS` to a local directory for screenshots. `check-data.mjs` includes `check-sections.mjs` for full compressed-output verification.

After installing the pinned viewer dependencies, run `node tests/check-teaching.mjs` to check all 72 quiz items, four question types, 49 nerve map entries and six map defaults against the actual compiled graph. This tests reference integrity. Independent scientific review remains pending.

## Organ pages

`node tests/check-organ-pages.mjs` checks that each organ has all five parts, that every source, file and checksum exists, the geometry of a cut, the ECG beats and the reviews. It also checks that every sentence from research names a paper and that `research/organ-page-statements.md` is up to date. With `--browser` it starts its own server and Chrome, opens every view on a desktop and a phone, answers every quiz, and tries the embedded form and a lesson link. `PART=desktop`, `PART=phone` or `PART=use` runs one third, `ONLY=heart` limits the views and `SHOTS` saves pictures in an existing folder.

## Reference and agent checks

- `node tests/check-records.mjs` verifies table and gap hashes, record ordering, claim citations, critical nerve targets and coverage arithmetic. Add `--upstream` after fetching the reference sources for a full field comparison.
- `node tests/check-agent.mjs` verifies the offline plugin, current snapshots, tool protocol, result bounds, identity and review status, plus all eleven coordinate entries. No additional packages are needed.
- `node tests/check-reference.mjs` uses the same Playwright setup and loopback server as the regional tests. It blocks external browser requests, selects a 3D part, checks the source trail, looks up a kidney marker and exercises phone layouts, the coverage browser, hand, foot, brain and thorax. Set `SHOTS` to an existing output directory for screenshots.

## Downloads and storage

`node tests/check-downloads.mjs` starts its own server and Chrome. It checks that every data file is in exactly one download, saves a ZIP while the connection breaks four times and compares every file in it, pauses a download and goes on after the page was closed, keeps a study for offline use and opens it with the server gone, replaces a file that has changed, and removes everything again.

## Exports, starters and licenses

- `node tests/check-kit.mjs` runs seven groups side by side in under a minute. It compares the asset index with the files, recomputes exported surfaces, movements and scan labels in a second way, tries unsafe folders and mixed licenses, runs every example in the guides, packs both npm packages and uses them in an empty project, and creates both starters. `--only=meshes,scan` picks groups. `--browser` also plays both starters in Chrome at desktop and phone width. `SHOTS=<folder>` keeps pictures.
- `node tests/check-licenses.mjs` finds the license of every file in `REUSE.toml` and compares it with the asset index. It stops if data has no license of its own or if a share-alike file is in the open plugin folder.
- `node tests/check-links.mjs` opens every local link in the documents.

## Anatomy tree and organ viewer

- `node tests/check-specimens.mjs` checks hashes, label counts, CT phases at both resolutions, simulation time series, GLB mesh names and branch membership. Every tree must partition into its source surfaces. This also runs with check-data.
- `node tests/check-viewer.mjs` starts its own temporary loopback server and a real Chrome tab. It uses the plugin command planner, validates renderer readback and tests the default whole body, three additional references, isolation, context, keyboard expansion, filter results, hidden parts after reload, undo, redo, canvas selection, mobile controls, lighting, CT cases, full-grid phases, independent simulation and access restrictions. No external site is needed. Set `SHOTS=output/playwright/tree` for local captures.
- `node tests/check-agent.mjs` exercises all model IDs and counts, response pagination and MCP protocol validation. For release checks follow [the agent guide](../docs/agents.md) in fresh client profiles.

## Image and motion checks

Run `node tests/check-data.mjs` to include the RGB and CT reconstruction, gated label volumes, lung topology and eye checks. These need only Node.js. With the checkout served on port 8000 and the optional test dependencies installed, run the following.

```sh
node tests/check-textures.mjs --browser
node tests/check-studies.mjs
node tests/check-viewer.mjs
```

The first browser test checks all axes, source sample fixtures, section picking, isolation and matching section counts. The second exercises the photo and frozen CT switch, preserved section location, lazy loading, previews, motion controls and layout in Chrome. The viewer test also drives motion and sections over the plugin's loopback transport. Use `SHOTS=output/playwright/function` for review images. Software-rendered browser timing includes decoding, display, automation and any concurrent work. Physical devices and human validation are separate checks.

## Moving scans

`node tests/check-heart-films.mjs` checks the 15 healthy hearts: checksums, published volumes, closed surfaces and the averages in the text. It is part of the data checks.

Run `node tests/check-cine-heart.mjs --browser`, `node tests/check-breath-images.mjs` and `node tests/check-scans.mjs`. The browser tests use the static server on port 8000. Checks cover the MRI crops, linked orthogonal planes, mask intensities, matched CT context, GLB integrity, mobile layout, enlargement and switching studies. The existing viewer test also checks these studies through the paired local agent.

## Movement, blood flow and endoscopy

Run `node tests/check-gait.mjs`, `node tests/check-flow.mjs` and `node tests/check-voice.mjs` to check the recordings independently. With FFmpeg installed the voice check also recomputes the brightness trace. Run `node tests/check-motion.mjs` for paired playback, layer selection, recorded values, CSV export and responsive layout.

The data suite also runs `check-running.mjs`, `check-squat.mjs`, `check-ct-atlas.mjs` and `check-scope-heart.mjs`. The browser tests exercise the seven CT groups, boundaries, selection, movement-specific layers, optical playback and opt-in behavior. The clinical video must remain unloaded on initial navigation.

Run `node tests/check-language.mjs` to compare every translated text with the English one, including its numbers. With `--browser` it opens 20 pages in each language at 320, 390, 1024 and 1380 pixels, looks for cut words and tries the language button, filters and search. It starts its own server.

Run `node tests/check-site.mjs` to check the 38 pages and their addresses, the retry after a dropped connection and the scan thumbnails. It also runs with `check-data.mjs`.

Run `node tests/check-navigation.mjs` against the static server to verify the section and page menus, saved routes, pinned pages, focus, keyboard controls and search filters. The new scan and airway data checks are `check-brain-mri.mjs` and `check-airway.mjs`. Both run under `check-data.mjs`.

Run `node tests/check-pupil.mjs` for detector area, stimulus boundaries, all 1,200 time samples and source digests. The motion and agent suites cover event selection, relative area, the last valid sample and requests past the end.

Run `node tests/check-probe.mjs` to exercise the paired viewer, grid round trips, true stored samples, measurement, crops and study playback. The reference values were decoded separately from cumulative run starts and lengths and, for color, the three delta-coded planes.

Use `node tests/check-dissection.mjs` for all specimen groupings and plate manifests. Add `--browser` to verify native planes in 16 scenes, frozen CT, original colors, responsive browsing, commands and source membership.

Run `node tests/check-trajectory.mjs` to verify ground positions and independently recompute marker differences. These checks also run under `check-data.mjs`. Use `check-motion.mjs` for path selection, limits and exposed agent values.

The probe suite includes grayscale endpoint and midpoint rounding, preservation of colored contours, odd dimensions and edges, live 4× clicks, 8× corner crops, saved settings and the paired plugin schema.

### Installed plugin and scan performance

Start the full static app on port 8000. Use a checkout with revision `7d608b5` in its history for the baseline. Run these sequentially on the same machine with no concurrent browser tests.

```sh
node tests/bench-sections.mjs --before > /tmp/atlas-before.jsonl
node tests/bench-sections.mjs > /tmp/atlas-after.jsonl
```

Compare `index`, `voxels` and all four `pixelHashes` for each study before interpreting timings. [Measured results and limitations](../research/scan-probe.md#interactive-section-benchmark) describe the reference run.

For the [installed plugin check](../docs/agents.md#install-in-codex), pass the installed directory explicitly. This starts its own paired viewer. The check uses the installed viewer and index, exercises visibility and separation, checks the scan and motion controls, and rejects requests outside that loopback origin.

In `check-motion.mjs`, the fixed-location velocity tests download both point CSVs, decode the inlet JSON and CMR float32 data separately, verify the coordinates, signed components, units, timing and speed for each frame, then exercise peak seeking, invalid input and clearing the probe.

## Whole-organ scans and shoulder motion

`node tests/check-data.mjs` includes both of these. They need only Node.js.

- `node tests/check-organ-scans.mjs` unpacks each of the nine scans, checks every stored value against its checksum, and checks box, donor, license, credit and opening view.
- `node tests/check-shoulder.mjs` works out joint angles and a sample of bone distances again from the stored poses and surfaces.

With the app served on port 8000, `node tests/check-organ-view.mjs` opens the 3D cut and the shoulder study in Chrome, moves the cut, checks saved links and looks at a phone width. Set `SHOTS` to an existing folder for images.

A browser test can print its last success line and then wait for minutes. On macOS, Chrome may start the Google updater, which keeps the output channel of the closed browser open. Stop that test by its process id. Its checks have already run.
