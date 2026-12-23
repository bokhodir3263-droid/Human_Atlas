# Human Atlas for agents

The plugin has three uses: look up cited anatomy, build something with real models and scans, and control the atlas viewer. The command line and MCP server run on Node.js 18+ with built-in modules. Lookups need no server, API key or network. The website and full-resolution images remain in the separate atlas checkout.

Free for commercial and non-commercial use with credit. [Name Human Atlas](../README.md#license-and-credit) and the source of each model. Nobody with clinical training has reviewed the atlas. Do not use it for diagnosis, treatment or planning a procedure.

## Build something

Ask your agent in plain words, for example "Make a game where children put the organs back" or "Simulate a needle path to the kidney". The agent starts with `atlas_guide` and gets ids, commands and limits for that kind of project.

| Tool | Example arguments | Result |
|---|---|---|
| `atlas_guide` | `{"task":"game"}` | Steps for a game, procedure, physics, print, imaging, web, lesson or data project |
| `atlas_create` | `{"template":"procedure","out":"/absolute/path/my-simulation"}` | A working project with models, credits and tests |
| `atlas_create` | `{"template":"viewer","ids":["organ:gait"],"out":"/absolute/path/walking"}` | A page for any models or movements, with recorded values |
| `atlas_assets` | `{"query":"kidney"}` | Models you may reuse, with frame, size and license |
| `atlas_export` | `{"ids":["organ:sio-liver"],"out":"/absolute/path/liver","triangles":20000}` | GLB, STL, OBJ or NRRD files, `CREDITS.md` and `atlas.json` |
| `atlas_path` | `{"id":"organ:ct-atlas","from":"61,-20,-160","to":"organ:ct-atlas:ct-atlas-kidney-left"}` | Every tissue on a straight line through a scan, with lengths and neighbours |

- `atlas_export` and `atlas_create` write only into a new folder, an empty folder or an earlier export. They never change the atlas.
- Parts line up only when `frame.id` is equal. Other frames are other people or scans.
- Share-alike sources need `shareAlike: true`. Without it the export stops and names the license.
- Read `notes` in the reply. It names lost branches, flat blue samples and phases.
- Model files come from the checkout. Without a checkout they are downloaded from the public release and checked against a stored hash. This works once a release with the plugin's version number is published.

The same tools run in a terminal, and `--help` after a command shows its options: `node plugins/human-atlas/cli.mjs create game --out ~/my-game`. Other programs can import `plugins/human-atlas/tools.mjs`, `mesh.mjs` and `volume.mjs`.

## Start from a checkout

Use an existing checkout of [Human_Atlas](https://github.com/bokhodir3263-droid/Human_Atlas), or fetch the plugin alone.

```sh
git clone --filter=blob:none --sparse --depth 1 https://github.com/bokhodir3263-droid/Human_Atlas.git
cd Human_Atlas
git sparse-checkout set .agents/plugins .claude-plugin plugins/human-atlas docs
node plugins/human-atlas/cli.mjs coverage
```

A sparse checkout supports retrieval. Use `git sparse-checkout disable` to populate the full checkout for app viewing or development. In a full checkout start the website with `python3 -m http.server 8000 --bind 127.0.0.1`. Append the returned `route` to `http://localhost:8000/app/`.

## Connect a full viewer checkout

From the full checkout run `node plugins/human-atlas/cli.mjs register` once. It saves the checkout path in `~/.config/human-atlas/viewer.json`. Repeat if it moves. A host can instead set HUMAN_ATLAS_ROOT to the absolute checkout path. The plugin runs without a server for lookups. For rendering it opens one local browser tab per MCP session with a loopback server on a temporary port. The default browser must support WebGL2. The URL stops serving files when the session ends. Copy the route to the static app for a durable link. The plugin cannot attach to arbitrary external pages.

## Install in Codex

From the repository root, choose these commands for the [Codex plugin system](https://developers.openai.com/plugins/build/plugins).

```sh
codex plugin marketplace add "$PWD"
codex plugin add human-atlas@atlas-local
codex mcp list
```

Start a new session and try `Use $human-atlas to check medial plantar supply to abductor hallucis and give the source row.` The portable manifests are `plugins/human-atlas/plugin.json` and `mcp.json`. A Codex compatibility manifest is also supplied.

To verify a local installation after registering the full checkout and installing the [browser test dependencies](../tests/README.md), run the following from the checkout.

```sh
version=$(node -p "require('./plugins/human-atlas/plugin.json').version")
node tests/check-installed.mjs "$HOME/.codex/plugins/cache/atlas-local/human-atlas/$version"
```

Adjust the path for a custom Codex home. This opens a fresh test browser with the installed plugin. Existing chats may still expose the older tool definitions.

## Install in Claude Code

Run the following in the same repository root for [Claude Code plugins](https://code.claude.com/docs/en/plugins-reference).

```sh
claude plugin marketplace add "$PWD"
claude plugin install human-atlas@atlas-local
claude mcp list
```

Start a fresh Claude Code session. Use `/human-atlas:human-atlas` or request the same evidence check in plain language. The host may require its normal trust confirmation before starting local tools. Claude Code also gets the skill `/human-atlas:human-atlas-build` for projects.

## Other MCP clients

Use a standard [stdio MCP](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports) server. Replace the example absolute path with the checkout location. Keep only one copy enabled in each client.

```json
{
  "mcpServers": {
    "human-atlas": {
      "command": "node",
      "args": ["/absolute/path/Human_Atlas/plugins/human-atlas/server.mjs"]
    }
  }
}
```

The MCP server uses newline-delimited JSON-RPC. It advertises 16 tools that only read, two that write a project folder you name, two display controls, one prompt per task guide, `atlas://catalog/coverage`, `atlas://catalog/evidence` and `atlas://record/{id}` with a percent-encoded ID. It accepts model IDs and a fixed set of viewer actions. It accepts no shell commands, or external URLs. File names are accepted only as the output folder of an export. A pairing key is removed from the address before sharing. The local server serves a restricted set of public atlas assets from the registered checkout. The host controls any separate web research and any data it sends to its model provider.

## Operate the anatomy tree

In a fresh session try "Open the full body. Expand Organs, Thorax and Heart. Highlight the heart in place. Separate the heart, hide the left ventricle and check the visible count." The following calls target a single tab. Use exact IDs returned by the provider.

| Tool | Example arguments | Effect |
|---|---|---|
| `atlas_tree` | `{}` or `{"id":"z:organs-thorax"}` | Roots or direct children, with path and source-aware counts |
| `atlas_models` | `{"query":"heart"}` or `{"id":"organ:ct-heart"}` | Find models or list surface IDs |
| `atlas_view` | `{"id":"z:all"}` | Open all regional layers, replacing the previous view |
| `atlas_control` | `{"action":"expand","id":"z:organs"}` | Expand a branch |
| `atlas_control` | `{"action":"select","id":"z:organs-thorax-heart"}` | Highlight the regional heart in context |
| `atlas_control` | `{"action":"separate","id":"z:organs-thorax-heart","spread":100}` | Show only the heart and separate its 15 supplied surfaces |
| `atlas_control` | `{"action":"hide","id":"part:Left ventricle"}` | Hide an individual part, leaving 14 visible |
| `atlas_view_state` | `{}` | Check actual visibility, pose, selection, phase and route after manual or automated changes |

Control also supports collapse, show, isolate, context, clear, assemble, undo, redo and reset. IDs prefixed with `surface:` refer to the independent mesh of a group in the active tree. They are control targets only. Expand the correct source first. A branch outside the active model is rejected. A visible count refers to enabled surfaces before camera occlusion and clipping. The response previews up to 30 hidden and expanded IDs. Undo history belongs to the current model. The link saves the selection, isolation, hidden surfaces, spacing, clip, camera and phase. Pairing credentials stay in the session.

For a detailed cardiac study use `atlas_view` with `{"id":"organ:ct-heart","spread":100}`. The 24 regions include computational valve planes. Use `{"id":"body:female:VH_F_heart"}` for a different specimen. For gated CT use `{"id":"organ:beat","motion":"play"}` or `{"id":"organ:beat","phase":40,"quality":"native"}`. Native inspection is paused. The separate chart at `{"id":"organ:ct-heart","panel":"flow"}` displays an independent simulation. Never imply that the sources are registered. A single surface cannot be anatomically separated. A view request for that case reports its fallback cut.

### Whole organs and shoulder motion

| Task | Arguments for `atlas_view` | What to check |
|---|---|---|
| Real heart, cut open | `{"id":"scan:heart-s-20-28"}` | `rendered`, `cut`, `hiddenShare`, `source` (the dataset DOI) |
| Move the cut on its own | `{"id":"scan:brain-ladaf-2021-17","axis":"y","motion":"play"}` | `playing`. Stop it with `atlas_control` and `{"action":"pause"}` |
| Choose the cut and angle | `{"id":"scan:eye-ladaf-2024-39","axis":"x","cut":40,"yaw":70,"pitch":10,"zoom":130}` | `axis`, `cut`, `yaw`, `pitch`, `zoom` |
| Arm raise at its highest point | `{"id":"organ:shoulder","metric":"upward","frame":149}` | `elevationDeg` 154.36, `scapulaUpwardDeg` 49.61 |
| Distance between the two bones | `{"id":"organ:shoulder","metric":"gap","layers":"bones,distance"}` | `closestBoneDistanceMm`. It is not a cartilage thickness. |

Find scans with `atlas_search` and `{"query":"brain","kind":"scan"}`. The scans carry no labels or body directions, so an agent must not name structures or sides from the picture. See [scan methods](../research/organ-scans.md) and [shoulder methods](../research/shoulder.md).

### Image and motion controls

Keep the checkout and the installed plugin on the same version. Each request below goes to `atlas_view`. Use `atlas_get` to inspect the model's original source and all its samples.

| Task | Arguments | What to check |
|---|---|---|
| Frozen heart, color | `{"id":"organ:sio-heart-and-pericardium","axis":"z","cut":44,"panel":"sections"}` | `specimenRGB`, `sectionIndex`, `sectionVoxels` |
| Same masked CT plane | `{"id":"organ:sio-heart-and-pericardium","axis":"z","cut":44,"panel":"ct"}` | `sectionCT` and the same index. The file is 8-bit grayscale without calibrated HU. |
| Heartbeat | `{"id":"organ:beat","motion":"play","panel":"sections"}` | Five segmented labels, 0–90 by 10% R–R. Timing is illustrative. |
| Lung displacement | `{"id":"organ:breath","color":"displacement","phase":5}` | State 18. The other phases are 0–10 by 1. Enclosed volume is an estimate from a surface. |
| Eye and light | `{"id":"organ:eye","target":"far","phase":100}` | 4 D demand. Change the target to `near` or `track`. The lens model, illustrative aperture and iris photograph have separate provenance. |

To advance one frame on any playback grid, send `{"action":"step"}` to `atlas_control`. Use `play` or `pause` to continue or freeze. The eye sweeps back and forth between 17 settings. Its phase steps are 6.25. Read `atlas_view_state` for the rendered sample and camera. `color: "parts"` restores the identification palette on photographed models. Segments from different source IDs cannot support claims about a single individual.

For a terminal preview run `node plugins/human-atlas/cli.mjs view organ:ct-heart --spread 100` and keep the process open. Ctrl+C ends it. Incremental control requires an active MCP session.

## Retrieve and verify

| Tool | Example input | Result |
|---|---|---|
| `atlas_coverage` | `{}` | Dataset counts, scopes, table slugs and code map |
| `atlas_search` | `{"query":"AQP2","table":"kidney"}` | Candidate IDs, source, evidence class and route |
| `atlas_get` | `{"id":"row:peripheral-nervous-system-organ-crosswalk:286"}` | Ordered raw fields, source DOI, CSV digest and relevant checks |
| `atlas_related` | `{"id":"body:female:VH_F_kidney","kind":"row"}` | Exact shared IDs and explicit links with direction |
| `atlas_evidence` | `{"status":"unresolved"}` | Research findings, uncertainty and supporting links |
| `atlas_sources` | `{"table":"heart"}` | Release citation, license, checksum and DOI |
| `atlas_gaps` | `{"table":"skeleton","category":"surface"}` | Unmatched concept IDs with example source rows |
| `atlas_atoms` | `{"pdb":"4HHB","serial":4431,"second":650}` | Atom records and straight-line separation in ångströms |

Start with `node plugins/human-atlas/cli.mjs help` for the same interface without an agent. Search pages default to eight items. Tree and surface lists default to 50. The page maximum is 200. Continue with `nextOffset`. IDs for source rows include the table and one-based logical CSV record number. Save DOI, version and hash with those IDs because numbering can change in future releases.

Use `status=scientific` to narrow a search to measurements, corroborated claims and published reference material. Check `atlas_evidence` separately for corrections and competing interpretations. A filtered result alone cannot prove a claim. For anatomy models use `status=model`. Read `status=unresolved` and `status=draft` explicitly. An illustration can be science-based while still supplying no direct measurement. See [the scientific review](../research/evidence-review.md).

## Updates and checks

The plugin is a snapshot. After pulling an updated checkout, refresh the marketplace and reinstall the local plugin in the host. For development, rebuild with `node pipeline/build-agent.mjs`, then run `node tests/check-agent.mjs`. See [the package notices](../plugins/human-atlas/README.md) and [the contributor guide](../AGENTS.md).

### Gated scan intensities

Use `atlas_get` on the model to list actual sample indices. `atlas_view` accepts `{"id":"organ:cine-heart","phase":10,"panel":"detail","color":"scan"}` for the enlarged cine MRI and `{"id":"organ:ct-breath","phase":5,"panel":"sections","motion":"play"}` for the chest CT. To isolate a moving structure use `atlas_control` with `{"action":"isolate","id":"organ:ct-breath:ct-breath-heart"}`. The tree also exposes the two lungs, esophagus, trachea and tumor. The chest motions are respiratory. For cardiac timing choose a separate gated cardiac study.

Check `phasePercent`, `scanTexture`, `sectionPhase`, `sectionVoxels`, `atrialCavityMl` or `lungContoursMl` as appropriate. The cine index runs from 0 to 19 by 1 and the CT from 0 to 9 by 1. Timing is illustrative. These are grayscale signal samples in a volunteer's left atrial cavity and treatment contours from a lung cancer case. See [cine MRI](../research/cine-heart.md) and [4D-Lung](../research/breath-images.md) for uncertainty and exclusions.

## Read and display one sample

Call `atlas_signals` with `{"id":"organ:gait","query":"knee"}` to browse traces, then with `{"id":"organ:gait","metric":"knee_angle_r","frame":33}` to inspect the fitted right knee angle. Pass the second object to `atlas_view` for synchronized playback. Verify the returned frame and unit before reporting a value. Use `atlas_control` with `{"action":"step"}` to advance one sample and `atlas_view_state` to read the result.

| Study | Example arguments for both the signal and the view |
|---|---|
| Walking | `{"id":"organ:gait","metric":"knee_angle_r","frame":33}` |
| MRI volume | `{"id":"organ:cmr-flow","metric":"meanSpeed","frame":5}` |
| Aortic inlet | `{"id":"organ:inlet-flow","metric":"meanW","frame":3}` |
| Vocal folds | `{"id":"organ:voice","metric":"luma","frame":0}` |

Use source units. The two velocity datasets are independent. The brightness trace uses image codes. Read method and limitations with each observation.

## Torso and motion examples

- Call `atlas_tree` with `{"id":"organ:ct-atlas"}` for seven browsing groups. `atlas_view` with `{"id":"organ:ct-atlas","panel":"sections","color":"scan"}` shows all 109 labels with matched CT. Use `atlas_control` with `{"action":"isolate","id":"organ:ct-atlas:ct-atlas-kidney-left"}`. Report a mask volume with its boundary warning. The C5 label has one voxel.
- `atlas_signals` and `atlas_view` both accept `{"id":"organ:running","metric":"ground_force_r_vy","frame":110}` or `{"id":"organ:squat","metric":"knee_angle_r","frame":76}`. Knee signs differ by model. The squat record contains no ground force measurement.
- `atlas_view` with `{"id":"organ:scope-heart","frame":0}` first shows a notice. Check `contentNotice` and `rendered`. Only when the person asks to see surgery, use `atlas_control` with `{"action":"show-footage"}` or let them use the local button. Check `videoReady` and `sourceFrame`. The excerpt starts at frame 696. The grant never travels in a URL.

## Brain MRI and airway

Use `atlas_tree` with `{"id":"organ:brain-mri"}` for seven groups including the left and right cortex. Open the left hippocampus with `atlas_view` and `{"id":"organ:brain-mri:brain-mri-left-hippocampus","panel":"sections","color":"scan"}`. Its label is automatic. The source signal and segmentation are distinct.

For `organ:airway`, `atlas_get` includes nearest image matches to the paper. The clinical video opens with a notice. Only after explicit requests for bronchoscopy use `atlas_control` with `{"action":"show-footage"}`. Report the match as an estimate. The brightness metric cannot establish ventilation.

## Pupil response

Use `atlas_view` with `{"id":"organ:pupil","frame":100,"metric":"area"}` to start at the first labeled onset. Use `atlas_signals` to compare the detector's area with frame 118 or to inspect light, blink and eye scores. The 1,200 samples use a variable clock. This is a camera estimate in square pixels. The circular diagram conveys area alone. The separate optics demonstration has no measured link to this eye.

## Inspect a voxel

`atlas_get` returns `voxelShape` and signed `voxelStepMm` for supported studies. Use `atlas_view` with a chosen mask and `voxel: "label"` to retrieve an actual example from that mask. For a group the largest visible member supplies the example.

```json
{"id":"organ:brain-mri","part":"organ:brain-mri:brain-mri-left-hippocampus","voxel":"label","panel":"detail","fromVoxel":"157,139,114"}
```

The returned `voxel` contains zero-based indices, visible mask keys, spacing and grayscale or RGB information. The example gives 160,143,114 with grayscale 74 and distance 5 mm. For a specific point pass `"voxel":"130,299,146"` on `organ:ct-atlas`. On `organ:sio-heart-and-pericardium`, `"voxel":"360,196,189"` together with `"panel":"ct"` reports RGB [97,53,40] and frozen CT code 79. `cut` denotes a percentage and cannot accompany explicit voxel coordinates. See [the limits](../research/scan-probe.md) before reporting values.

## Registered multi-organ scenes

Search `atlas_models` for “heart and lungs” or “kidneys and vessels”. Use `atlas_get` to identify `assembly`, `sourceModels` and `edgeLabels`. The stable ID `organ:sio-set-chest` covers 14 surfaces. Call `atlas_tree` on that ID before selecting an individual part. Each scene has distinct part IDs for control. Source model IDs establish when a surface is reused.

For the photographed plane use `atlas_view` with `{"id":"organ:sio-set-chest","voxel":"295,141,138","panel":"detail"}`. Change the panel to `ct` for the corresponding CT. To disassemble the heart branch send `atlas_control` with `{"action":"separate","id":"organ:sio-set-chest:group-heart-and-pericardium","spread":65}`. Return to `reset` before measuring. These are selections from one frozen specimen.

## Following a joint or marker

Use `atlas_signals` with `{"id":"organ:gait","query":"R.Knee"}` to find observed coordinates and the optical-to-model distance. Open `atlas_view` with `{"id":"organ:gait","metric":"fit_R.Knee","frame":62,"layers":"bones,markers,trail,grid,follow"}`. The `trajectory` result includes the ground-frame point, fitted position and gap, plus the first sample in the path. A `trail` uses up to 0.5 s of the exported timeline.

Use `joint_ankle_r_y` in `organ:running` or `com_y` in `organ:squat` to inspect fitted positions. The running and squat examples do not contain observed marker tracks. [Interpretation and checks](../research/trajectory.md).

### Magnify the section

For an enlarged scan pass `sectionZoom` as 1, 2, 4 or 8. The optional `black` and `white` arguments are integers in 0–255, with black below white. Use `panel: "ct"` for frozen specimens when adjusting contrast.

```json
{"id":"organ:brain-mri","voxel":"160,143,114","sectionZoom":4,"black":20,"white":125}
```

Read `state.sectionRegion` for the actual pixel rectangle and `state.displayRange` for the active grayscale bounds. The probe returns stored display codes before this adjustment. These controls operate on the enlarged plane only. Camera zoom remains independent.

## One location over the velocity cycle

Run `atlas_view` with `{"id":"organ:cmr-flow","probe":517,"frame":5}` or `{"id":"organ:inlet-flow","probe":12,"frame":3}`. Read `state.probe.speedByFrame`, `state.probe.peakFrame` and `state.speedUnit`. Repeat the same request with that zero-based peak frame to inspect its components. The probe stays at one source-grid position. The regional signal in `state.value` can peak at a different time. Preserve the [registration and timing caveats](../research/flow.md).
