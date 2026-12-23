# Human Atlas handoff for Opus 5.6

The owner wants a fast, responsive atlas for learners and researchers, from whole-body anatomy to individual atoms. Preserve scientific provenance, open reuse terms and agent control. Keep the whole-body tree as the default. A click on a name highlights it in context. Hiding, isolation and separation remain explicit actions.

## First five minutes

Work from a full checkout of main. Read [AGENTS.md](../AGENTS.md) and [RULES.md](../RULES.md). Check the working tree before editing. The app is static and needs no build.

```sh
git status -sb
node plugins/human-atlas/cli.mjs coverage
python3 -m http.server 8000 --bind 127.0.0.1
```

Open the [body tree](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/regional/all), [eight-view tour](https://bokhodir3263-droid.github.io/Human_Atlas/docs/tour/) and [searchable review](https://bokhodir3263-droid.github.io/Human_Atlas/docs/review/). In GitHub, use the [illustrated tour](tour/README.md) and [43-item checklist](review/remaining.md). These committed files work without any previous browser output, local caches or user-specific paths.

The audit captures app revision `0b7251c` and plugin 1.11.0. Recheck current data for later commits. The [coverage tables](../research/coverage.md) and [study notes](../research/README.md) take precedence over historical planning documents. See [agent setup](agents.md) for Claude Code, Codex and MCP. The plugin controls a dedicated paired tab. Retrieval works offline. Viewing requires a registered full checkout and WebGL2.

## Added on 22 December 2026

- Thirty photographed soft organs open on their recorded section. **Slice through** moves the cut. The rule for the starting cut is in [build-interiors.mjs](../pipeline/build-interiors.mjs).
- Nine whole organs from the Human Organ Atlas open as a 3D cut or three slices. They have no labels. See [methods and limits](../research/organ-scans.md).
- Five recorded shoulder movements show two real bones with calculated angles and distances. See [methods and limits](../research/shoulder.md).
- Every page uses one design with a light and two dark themes. Five sections hold 32 pages. The regional viewer follows the same colours. See [the menu structure and its evidence](../research/navigation.md).
- Seven frozen-specimen models contain flat blue samples in hollow organs. The viewer names them. [What is known](../research/textures.md#flat-blue-areas).
- The 43-item review above still describes revision `0b7251c`. Items about separable parts, nerves, vessels, registration and expert review remain open.

## Added on 23 December 2026

- The atlas has a new frame. The sections stand in a bar at the left, the pages and the list of the open page in one contents column, and the tools in one tray under the picture. See [the reasons and the measured change](../research/navigation.md#the-frame-of-a-page).
- Opening a section no longer changes the page. Links into another section name it and leave a way back.
- The interface uses the typeface Jost, packed by [build-font.mjs](../pipeline/build-font.mjs).

## Suggested first task

The owner wants to open any organ and see its interior. Start with [the model inventory](review/organ-models.csv). Of 223 top-level organ entries, 192 have a single surface. The 31 multipart entries include 16 regional sets and repeat anatomy. The [5,873 mapping issues](review/mapping-gaps.csv) describe reference links and identifiers. They cannot establish how many organs are missing.

1. Compare the [six-part photographed heart](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/sio-heart-and-pericardium?spread=100&yaw=42&pitch=19) with the [single-surface gallbladder](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/sio-gallbladder). Check the tree, isolation, section control, saved link and agent response for each.
2. Make the difference between separable parts, a recorded section and a surface-only cut clear before the user acts. The agent currently substitutes a central cut for single-surface separation. Inspect the returned warning. Keep the anatomy unchanged when the source has no internal labels.
3. For deeper anatomy, choose one high-value organ and document exactly which parts an openly licensed acquisition supplies. Record the source and license before importing assets. Preserve native coordinates, attribution, uncertainty and cropped boundaries. Validate labels and geometry against the source. Report missing evidence explicitly.

Other priorities include individual nerve paths, soft tissue and attachments, real color during motion, coupled heart and blood flow, lung and eye mechanics, validated whole-body biomechanics, registered cross-scale views and physical-device testing. The owner has not selected an order among these.

## Evidence boundaries

- The 16 photographic dissections reuse one frozen donor. The grayscale moving scans and separate optical videos do not establish living color for the same moving 3D organ. Never map unrelated recordings together as if registered.
- Heart labels, atrial cine MRI, valve reconstructions, ECG and velocity studies are independent. Preserve the MRI flow alignment caveat. Keep local velocity separate from volume flow.
- Walking, running and squatting replay fitted trials. Marker fit cannot establish bone motion accuracy. The pupil trace and optical model are separate.
- Track specimen changes in the kidney, pancreas and blood journeys. The missing registrations and expert reviews remain open. Check [research questions](../research/further-research.md) and [provenance](../data/PROVENANCE.md).

## Verify and report

Use Node 18+ and run these commands from another terminal. Browser checks require Chrome and test dependencies. Choose checks matching the change from [tests](../tests/README.md).

```sh
node tests/check-agent.mjs
node tests/check-data.mjs
npm ci --prefix tests
node tests/check-viewer.mjs
node tests/check-navigation.mjs
node tests/check-probe.mjs
```

Preserve existing links, scientific labels and plugin behavior. Compare desktop and phone-width screenshots and measure performance before and after. Distinguish emulation from physical-device testing. Report the revision, changed files, tests, limitations and direct links to inspect. Follow the owner's current instructions for pushing or publishing.
