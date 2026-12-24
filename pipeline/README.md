# pipeline/

Rebuilds `data/` from the upstream files. Not needed to run the atlas.

| Script | Input | Output |
|---|---|---|
| `fetch-hra.mjs <stage dir> [--release v2.6] [--commit <hra-kg commit>]` | The HRA release list in `hubmapconsortium/hra-kg` and the HRA open-data storage | A stage folder with the whole-body models, tables, tissue drawings and credit records, each checked against the release's own size and SHA-256, and `sources.json` |
| `build-body.mjs <united.glb> <male\|female> <part table.csv> <data dir>` | Staged whole-body GLB and that donor's part table | `data/body/<sex>/<system>.glb`, `data/catalog/body-<sex>.json` |
| `build-bp3d.mjs <BodyParts3D_data dir> <data dir> [--commit <sha>]` | The folder `assets/BodyParts3D_data` of `github.com/Kevin-Mattheus-Moerman/BodyParts3D` (about 1.3 GB of STL) | `data/body/bp3d/<group>.glb`, `data/catalog/body-bp3d.json`, `bp3d-files.json` |
| `build-catalog.mjs <stage dir> <uberon-edit.obo> <cl.obo> <data dir>` | Staged credit records, 2D drawings and table, Uberon, Cell Ontology | `data/catalog/organs.json`, `tissue.json`, `terms.json`, `hra-sources.json`, `data/tissue/*.svg` |
| `build-markers.mjs <data dir> [--file <csv>]` | The kidney ASCT+B table of the HRA release (downloaded from the pinned hra-kg commit, checked against the release checksum) | `data/catalog/markers.json` |
| `build-scan.mjs <data dir>` | The public Human Organ Atlas N5 stores of one donor's kidney scans | `data/scan/*.u8`, `data/catalog/scans.json` |
| `build-organ-scans.py [organ…]` | The public Human Organ Atlas stores of nine whole organs, their metadata files and DataCite records | `data/scan/*.u8d.gz`, `data/catalog/organ-scans.json` |
| `build-shoulder.py [--archive <database.zip>]` | Zenodo record 7542486 | `data/shoulder/`, `data/catalog/shoulder.json` |
| `build-interiors.mjs [--check]` | `data/catalog/textures.json` and its volumes | `data/catalog/interiors.json`: the starting cut of each photographed specimen and its share of flat blue samples |
| `render-scan-previews.mjs` | `data/catalog/organ-scans.json`, its volumes, the scan view, Chrome and a local server | `data/scan-previews/` and `data/catalog/scan-previews.json`: one picture per whole organ |
| `write-preloads.mjs [--check]` | The imports of `app/js/main.js` | The preload block in `app/index.html`. Run it after changing any start import |
| `build-downloads.mjs [--check]` | Every file in `data/`, the catalogs and `REUSE.toml` | `data/catalog/downloads.json`: the list on the Downloads page with sizes, checksums, licenses and credits. Run it after any change in `data/`. `build-site.mjs` writes a longer list for the website, with the app itself for offline use |
| `write-credits.mjs` | The catalogs | The generated blocks of `ATTRIBUTION.md` and `data/PROVENANCE.md` |
| `write-statements.mjs` | `app/js/explore-facts.mjs` | `research/organ-page-statements.md`, every sentence of the organ pages with its paper |
| `build-agent.mjs [--check]` | The catalogs, tables and models | `plugins/human-atlas/index/` and `share-alike/`. It calls `build-assets.mjs`, which reads every reusable surface, scan and movement and records its hash, frame, size, credit and license |
| `make-public-copy.mjs --out <folder> --author <no-reply address>` | The committed files | A copy without the old history, checked for private details and broken links. It sends nothing. See `docs/release.md` |
| `write-coverage.mjs` | The catalogs | `research/coverage.md`: what each body contains per system, and how far the kidney route reaches. `--check` only compares |
| `read-bend-course.py` | Table in the supplement of Breen and colleagues 2021, given as a file. The charts of the same supplement can be given to compare | `data/catalog/bend-course.json` |
| `fetch-molecules.mjs` | `data/catalog/molecules.json`, files.rcsb.org | `data/molecule/<ID>.pdb`, `data/catalog/molecule-files.json` |

Order: `fetch-hra.mjs`, `build-body.mjs` for both donors, `build-bp3d.mjs`, `build-catalog.mjs`, `build-markers.mjs`, `build-scan.mjs`, `write-credits.mjs`, `write-coverage.mjs`, then `node ../tests/check-data.mjs`. For HRA v2.6:

```
node fetch-hra.mjs stage
node build-body.mjs stage/ref-organ/united-male/3d-vh-m-united.glb male stage/ref-organ/asct-b-3d-models-crosswalk/VH_M_asct-b-3d-models-crosswalk.csv ../data
node build-body.mjs stage/ref-organ/united-female/3d-vh-f-united.glb female stage/ref-organ/asct-b-3d-models-crosswalk/VH_F_asct-b-3d-models-crosswalk.csv ../data
node --max-old-space-size=6000 build-bp3d.mjs <BodyParts3D checkout>/assets/BodyParts3D_data ../data --commit <sha of the checkout>
node build-catalog.mjs stage <uberon-edit.obo> <cl.obo> ../data
node build-markers.mjs ../data
node build-scan.mjs ../data
node write-credits.mjs
node write-coverage.mjs
```

`fetch-hra.mjs` needs no packages. It downloads about 690 MB and keeps files that are already correct. The stage folder is not part of the repository.

`fetch-molecules.mjs` stands alone: it needs no packages, only Node.js 18 or newer and access to files.rcsb.org. It refuses a file whose HEADER line does not name the entry asked for. Use `--missing` to skip files already matching their manifest hashes.

Run `node build-previews.mjs` with Playwright and Chrome installed, serving the root on port 8000. Set PLAYWRIGHT_PATH to the Playwright ESM entry if installed elsewhere. See data/PROVENANCE.md.

`build-scan.mjs` downloads about 60 MB and writes 40 MB. It stops if a block's header does not match the level it was asked for.

`tissue-notes.json` is read by `build-catalog.mjs`. It holds written observations for 2D table rows that match nothing in their drawing. A row with no note gets the bare fact. With HRA v2.6 no row is unmatched, so the file holds no notes.

The part table of HRA v2.6 has no header row and eight columns; `lib/csv.mjs` also still reads the older layout with a header.

- Node.js 20 or newer, then `npm install` in this folder (versions pinned in `package.json`).
- Upstream files, versions and checksums: `data/PROVENANCE.md` and `data/catalog/hra-sources.json`.
- The original body pipeline welds and Draco-compresses meshes. Navigation derivatives are separate. Vertex colours, UVs and tangents are dropped (the models have no textures); material colours are kept.

## New local records

Rebuild from the repository root. The viewer needs none of these dependencies. Use Python with venv support and curl. Node dependencies are locked separately in pipeline and tests.

```sh
npm ci --prefix pipeline
npm ci --prefix tests
python3 -m venv pipeline/.cache/analysis
pipeline/.cache/analysis/bin/python -m pip install numpy==2.2.6 nibabel==5.3.2 numcodecs==0.15.1
python3 pipeline/fetch-field.py
pipeline/.cache/analysis/bin/python pipeline/build-field.py
node pipeline/build-lod.mjs
```

The fetcher caches 42 inputs under `pipeline/.cache/field`. The two byte ranges depend on the exact Zenodo archive. The builder verifies CT members, grids, the ECG header and all 12 lead checksums. Compare [field.json](../data/catalog/field.json) with its prior version before accepting changes to the source. All overview GLBs derive from existing local system files. The LOD builder decodes every result to count the actual triangles after Draco encoding.

With the server on localhost port 8000 and Chrome available, regenerate previews after both builds.

```sh
PLAYWRIGHT_PATH="$PWD/tests/node_modules/playwright/index.mjs" node pipeline/build-previews.mjs
node tests/check-data.mjs
```

WebP hashes can change with browser and graphics versions. Inspect regenerated previews. All 33 image outputs, their sources and their operations are in [previews.json](../data/catalog/previews.json).

## Regional anatomy and Visible Human CT

- Run `python3 pipeline/import-regional.py` and `python3 pipeline/build-regional.py` to rebuild the pinned model, study records, viewer, notices and corresponding source zip. The model importer reads the upstream archive directly. It never extracts the noncommercial models into the site.
- For a geometry cross-check, unpack the original pinned `Z-Anatomy.zip` under `pipeline/.cache/regional/` after verifying its digest in the catalog. Run `blender --background --factory-startup --disable-autoexec pipeline/.cache/regional/Z-Anatomy/Startup.blend --python-exit-code 1 --python pipeline/inspect-regional.py` followed by `node pipeline/audit-regional.mjs` with the pipeline npm dependencies installed.
- CT requires Python with NumPy and pydicom 3.0.1. Run `python3 pipeline/fetch-sections.py` followed by `python3 pipeline/build-sections.py`. Harvard Dataverse supplies 2,979 source DICOM files. Allow approximately 3 GB including the ignored download cache. Re-running verifies existing inputs. The output site contains no DICOM headers. Run `node tests/check-data.mjs` after regeneration.
- Run `python3 pipeline/audit-sections.py` with the input cache intact to compare every losslessly decoded axial voxel with its source.

## Reference and agent builds

Run from the repository root with the pipeline dependencies installed using `npm ci --prefix pipeline`. No download is needed to build the plugin from checked-in catalogs.

```sh
node pipeline/fetch-reference.mjs
node pipeline/build-reference.mjs
node pipeline/write-coverage.mjs
node tests/check-records.mjs --upstream
node pipeline/build-agent.mjs
node tests/check-data.mjs
node tests/check-agent.mjs
```

The fetcher requires curl, verifies 42 versioned CSV and metadata pairs and retains them under `pipeline/.cache/reference`. Use `--offline` with the fetcher to validate existing cache entries. The build checks the pinned inventory and individual licenses. See the [source registry](../research/sources.json) and [provenance](../data/PROVENANCE.md). Keep editorial findings in `research/evidence.json`. Inspect the source record again when upgrading a table.

The agent builder reads local catalogs, the regional study sources, the shared row decoder and the ten PDB records. `node pipeline/build-agent.mjs --check` verifies the packaged index. Rebuild after any relevant catalog, marker comparison or claim change. Keep plugin versions in sync.

## Independent organ models

The committed outputs need no build. To reproduce them from the root, use curl, Node with the locked pipeline dependencies, and a Python 3.14 build with zstd tar support. The version pins below match the build environment.

```sh
npm ci --prefix pipeline
python3.14 -m venv pipeline/.cache/sio/env
pipeline/.cache/sio/env/bin/python -m pip install numpy==2.5.5 scipy==1.18.1 scikit-image==0.26.0 nibabel==5.5.0 openpyxl==3.1.5 Pillow==13.0.0
pipeline/.cache/sio/env/bin/python -u pipeline/build-specimens.py
node pipeline/write-coverage.mjs
node pipeline/build-agent.mjs
node tests/check-data.mjs
node tests/check-agent.mjs
```

The builder verifies original hashes, including every valve file in valve-pins.json and a fixed range of the simulation archive. It keeps large downloads and intermediates under pipeline/.cache/sio. It invokes pack-specimens.mjs to encode and decode-check each mesh and write the manifest. See [the exact transformations](../data/PROVENANCE.md#independent-specimen-references). If a source changes, review the new scientific meaning and permissions before updating any pin.

## Section images and motion

Start with the independent organ build above, the same Python environment, and the pinned pipeline dependencies. From the repository root, run the following.

```sh
pipeline/.cache/sio/env/bin/python pipeline/build-textures.py
pipeline/.cache/sio/env/bin/python pipeline/build-cardiac-sections.py
node pipeline/build-respiration.mjs
node pipeline/build-eye.mjs
node pipeline/write-coverage.mjs
node pipeline/build-agent.mjs
```

The [texture](../research/textures.md), [heart](../research/cardiac-sections.md), [lung](../research/respiration.md) and [eye](../research/eye.md) methods specify the inputs, transforms and limits. For the [icons](../app/vendor/icons/README.md), use the pinned npm archives. The interface typeface is packed with `node pipeline/build-font.mjs <Jost.ttf>` from the variable TrueType file of Jost 3.710, whose hash the script checks. For navigation previews, start the local static server and install the optional test dependencies. Run `node pipeline/render-organ-previews.mjs` with Chrome. It writes nine WebP files and a separate manifest with input hashes. These rendering outputs can vary with the installed browser.

## Gated intensity studies

Run `python3 pipeline/build-cine-heart.py` with the [cine MRI dependencies](../research/cine-heart.md) and `python3 pipeline/build-breath-images.py` with the [4D-Lung dependencies](../research/breath-images.md) and existing pipeline npm packages. Both verify public inputs and write to separate case-specific folders. The [15 healthy hearts](../research/heart-films.md) need `fetch-heart-films.py` (9.06 GB) and then `build-heart-films.py` with `shapes`, `masks`, `films` and `list`, in this order. All download caches remain local. With the server on port 8000, run `node pipeline/render-organ-previews.mjs`. Update coverage, rebuild the agent index and run the scan checks before publishing.

## Motion studies

See [walking](../research/gait.md), [blood velocity](../research/flow.md) and [endoscopy](../research/voice.md) for the pinned inputs and Python dependencies of `build-gait.py`, `build-flow.py` and `build-voice.py`. Run each from the repository root. Use `node pipeline/render-motion-previews.mjs` for thumbnails, then rebuild coverage and the agent index. The separate `signals.json.gz` carries offline samples with the same IDs and units as the browser.

The [torso CT builder](../research/ct-atlas.md) uses Python to align labels and Node to encode meshes. [Running](../research/running.md) and [squatting](../research/squat.md) reuse the walking converter with separate model definitions. Follow [the cardiac movie recipe](../research/scope-heart.md) to reproduce the silent excerpt with FFmpeg. The motion thumbnail builder skips content requiring a disclosure.

[Brain MRI](../research/brain-mri.md) uses `build-brain-mri.py` and shares sparse voxel packing and GLB encoding with the torso CT. [Airway](../research/airway.md) uses `build-airway.py` to verify the supplement, repackage its stream and search every video frame for nearest figure matches.

Rebuild numerical pupillometry with `python3 pipeline/build-pupil.py`. This downloads a verified 50,011-byte ZIP range. Run `node pipeline/render-motion-previews.mjs` for the preview. Review [the source and omissions](../research/pupil.md) before adding trials.

For the registered specimen scenes run `node pipeline/build-assemblies.mjs`, `python3 pipeline/build-dissection.py` (NumPy and Pillow) and `node pipeline/render-organ-previews.mjs --dissections` with a local server on port 8000 and Playwright installed under tests. These operate on the pinned local specimens and texture files.

## Whole organs and shoulder motion

Both Python scripts list their packages in the file header, so `uv run pipeline/build-organ-scans.py` and `uv run pipeline/build-shoulder.py` install what they need in a temporary environment. The scan builder reads about 400 MB and stops when a DOI has no CC BY 4.0 entry. Name one or more organs to rebuild only those. Then run `write-credits.mjs`, `write-coverage.mjs` and `build-agent.mjs`. For new motion studies run `node pipeline/render-motion-previews.mjs <study id…>` to render only their thumbnails. [Scan methods](../research/organ-scans.md) and [shoulder methods](../research/shoulder.md).
