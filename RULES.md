# Rules

Short rules for anyone (person or AI) changing this repository.

## Data

1. **No invented content.** Shapes, names, ids and definitions come from a listed source. If a source is silent, show nothing or say "not provided by the source". Never write anatomy text from memory.
2. **Source first.** A library is listed in `research/sources.json` with its license before any file from it enters `data/`.
3. **Human only.** No other species unless asked for explicitly. Cross-species text (Uberon definitions) is labelled as such.
4. **Measured is not predicted.** Experimental data and model predictions (AlphaFold and similar) are never mixed without a visible label.
5. **Licenses.** Only CC0, CC BY or equally open data is bundled. Non-commercial and share-alike sources are linked, not copied, unless decided otherwise in writing here.
   - **Decided 2026-12-18: BodyParts3D 3.0 (CC BY-SA 2.1 Japan) is bundled**, on the owner's request to fill the organs HuBMAP lacks. Conditions: it stays a separate body, never merged into the HuBMAP models; its files live only in `data/body/bp3d/`, `data/catalog/body-bp3d.json` and `data/catalog/bp3d-files.json`; those files keep the BodyParts3D license and credit line (see `ATTRIBUTION.md`) under any future license of this repository; the app shows the credit and the license wherever the body is shown.
   - **Agent lookup metadata, 2026-12-19.** The requested portable plugin also carries a separate BodyParts3D name, identifier and route index in `plugins/human-atlas/share-alike/bp3d.json.gz` with the same DBCLS credit and CC BY-SA 2.1 Japan terms. Geometry stays in its original locations. Keep Z-Anatomy metadata and GPL teaching records in their separately licensed files. The source packages and attribution are described in the plugin README.
   - **2026-12-22, open source.** Own code is under Apache 2.0 with a `NOTICE` file and own documents are under CC BY 4.0. The owner wants free use for any harmless purpose, commercial or not, and a credit to Human Atlas. Every export and starter therefore writes "Made with Human Atlas". Avoiding harm is a request, because an open license cannot exclude a use. Everything under a share-alike license or the GPL that the agent plugin carries is in `plugins/human-atlas/share-alike/`, a package of its own. The main package never contains it. `REUSE.toml` names the license of every file, and `tests/check-licenses.mjs` compares it with the asset index.
   - **2026-12-19.** The requested regional viewer in `app/vendor/regional/` is a separate GPL-3.0-or-later application with its corresponding source, draft teaching records and license. Its pre-2027 Z-Anatomy meshes in `data/body/z-anatomy/` remain CC BY-SA 4.0, separate from all other models. Exclude the noncommercial inner ear and kidney material. Keep visible licensing, educational limits and provenance. The search index in `data/catalog/regional.json` retains the source licenses.
6. **Provenance.** Every file in `data/` is traceable through `data/PROVENANCE.md`: upstream file, version or commit, checksum, what was changed.
7. **No silent loss.** No mesh simplification, cropping or renaming without recording it in `data/PROVENANCE.md` and in the catalog JSON.
8. **Generated files are not edited by hand.** Change `pipeline/` and rebuild.
9. **Upstream errors are reported, not patched quietly.** List them in `research/further-research.md`.

## Structure

- `app/` code only. `data/` data only. `research/` documents only. `pipeline/` build scripts only.
- File names: lower case, words joined by hyphens, no spaces. Upstream file names are kept for copied files.
- Each folder keeps a `README.md` of a few lines: what is in it, how it is produced.
- Upstream originals (hundreds of MB) are not committed; the pipeline downloads them.
- No build step for `app/`. Third-party code lives in `app/vendor/` with its license file and exact version.

## App

- Every panel that shows a fact also shows its source and license.
- The app works offline for bundled data. Anything loaded from the internet says so on screen.
- Dissection preserves shape and proportions. Mark separated and isolated views. Gated playback may switch between source segmentations with visible method and timing limits. Never synthesize intervening anatomy.

## Commits

- One topic per commit: research, data, pipeline, app.
- A data commit names the upstream version it was built from.
- Run `node tests/check-data.mjs` before committing changes to `data/`.
