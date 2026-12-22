# Human Atlas

Human anatomy for agents. Search cited records, take 3D models, scans and recorded movement into your own project, and control the atlas viewer. Works with Claude Code, Codex and every MCP client that starts a local server. Needs Node.js 18 or newer and no other package. See the [installation guide](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/docs/agents.md).

Free for commercial and non-commercial use with credit. Write "Made with Human Atlas, https://github.com/bokhodir3263-droid/Human_Atlas" where people can see it, and name the authors of each model. No anatomist or clinician has reviewed the atlas. It is not a medical device and not for diagnosis, treatment or planning a procedure.

## Build something

```sh
node cli.mjs guide                                       # list the task guides
node cli.mjs guide game                                  # ids, commands and limits for one task
node cli.mjs create game --out ~/my-game                 # a working organ puzzle
node cli.mjs create procedure --out ~/my-simulation      # a needle path through a real CT
node cli.mjs create viewer organ:gait --out ~/my-page    # any model or movement with its recorded values
node cli.mjs assets kidney                               # models you may reuse
node cli.mjs export organ:sio-liver --out ./liver --triangles 20000
node cli.mjs path organ:ct-atlas --from 61,-20,-160 --to organ:ct-atlas:ct-atlas-kidney-left
```

An export holds GLB, STL, OBJ or NRRD files, `CREDITS.md` with ready credit text, and `atlas.json` with units, axes, sizes and licenses. Model files come from a registered checkout. Without one they are downloaded from the public release and checked against a stored hash. That needs a published release.

## Look something up

```sh
node cli.mjs help
node cli.mjs tree z:organs-thorax
node cli.mjs models heart
node cli.mjs get organ:breath
node cli.mjs get organ:eye
node cli.mjs search "medial plantar nerve" --limit 4
node cli.mjs get row:peripheral-nervous-system-organ-crosswalk:286
node cli.mjs related body:female:VH_F_kidney --kind row
node cli.mjs gaps --category surface --table skeleton
node cli.mjs evidence --status unresolved
node cli.mjs atoms --pdb 4HHB --serial 4431 --second 650
```

Start `node server.mjs` through an MCP client. Tools with `readOnlyHint` only read. `atlas_export` and `atlas_create` write into a new folder that you name. `atlas_view` opens a model and `atlas_control` operates the paired tab in place. It opens the default browser on a private loopback port and waits for a renderer response. Register a full checkout with `node plugins/human-atlas/cli.mjs register` from its root before using an installed plugin for rendering. The checkout itself stays unchanged. See the installation guide for examples, server lifetime and controls. Source links lead to the original providers. The plugin is an educational index. Human studies, other reference material, teaching drafts and simulations have separate evidence labels.

## Sources and rights

The organ metadata uses [Höhne et al.](https://doi.org/10.5281/zenodo.15882019), [Rodero et al. CT](https://doi.org/10.5281/zenodo.4590294), [Tautz et al.](https://doi.org/10.5281/zenodo.2702813) and [Rodero et al. simulations](https://doi.org/10.5281/zenodo.23058223) under CC BY 4.0. [Duke PROMISE labelmaps](https://github.com/Project-MONAI/monai-physio/blob/e9ac83f1edbec787b2f6f242f2feade7cbc45e33/data/Duke-Heart-4DLabelmaps/README.md) are CC BY, Dr. W. Paul Segars, Center for Virtual Imaging Trials, Duke University. See [Malin et al.](https://doi.org/10.1002/mp.17945). The plugin indexes names, routes and file hashes. Geometry is in the full checkout.

The code is under the [Apache 2.0 license](LICENSE). Keep [NOTICE](NOTICE) with every copy or changed version. The guides and records of this project are under CC BY 4.0. The data keeps its original terms. Everything under a share-alike license is in the separate folder `share-alike`, which is its own npm package. The other tools work without it.

- `index/reference.json.gz` and the reference metadata in `index/atlas.json.gz` contain [HuBMAP ASCT+B Tables](https://humanatlas.io/asctb-tables) v2.6, Quardokus, Herr, Record and Börner, 2026. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Tables are trimmed, dictionary encoded and indexed. Use `sources --table kidney` or another slug for the author list, version and DOI. The anatomy and drawing labels include HRA 3D organs and diagrams, CC BY 4.0.
- The general index also includes names, definitions and synonyms from [Uberon](https://github.com/obophenotype/uberon), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/), and [Cell Ontology](https://github.com/obophenotype/cell-ontology), CC BY 4.0. Other study entries carry their original URLs and licenses. The index stores metadata and links to images.
- `index/coordinates.json.gz` extracts atom identifiers, coordinates and occupancy from ten [RCSB PDB](https://www.rcsb.org/) entries, CC0. Each result carries the original file digest and accession. The [wwPDB field definitions](https://www.wwpdb.org/documentation/file-format-content/format33/sect9.html) describe this format.
- `share-alike/bp3d.json.gz` retains **BodyParts3D, Copyright© The Database Center for Life Science licensed by CC Attribution-Share Alike 2.1 Japan**. [CC BY-SA 2.1 Japan](https://creativecommons.org/licenses/by-sa/2.1/jp/). Separate 3.0 lookup labels, FMA identifiers and navigation links.
- `share-alike/z-anatomy.json.gz` contains indexed part names with laterality cautions from the [filtered Z-Anatomy model](https://github.com/Z-Anatomy/Models-of-human-anatomy/tree/4a317a3b751835be3f4dcbc5550d3b7cd2cb8e97), [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Regions follow Musi's viewer. Excluded noncommercial structures are absent.
- `share-alike/teaching.json` contains the editable, adapted study records from [Musi's Live Anatomy Atlas](https://github.com/musi27/live-anatomy-atlas/tree/a2b1f79ad94269ce78f7b10a36501644f874216e), GPL-3.0-or-later. See [license text](share-alike/gpl-3.txt). The Human Atlas adaptation of 19 December 2026 adds links, exclusions, named motor comparisons and a corrected gluteal association. All teaching records remain drafts. No warranty.

See [attribution](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/ATTRIBUTION.md) and [source lineage](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/data/PROVENANCE.md). `pipeline/build-agent.mjs` assembles the generated snapshot. Its file hashes are in `index/manifest.json` and `share-alike/manifest.json`. [Bundled libraries](vendor/README.md) are listed apart.

## Viewer studies

With the matching full checkout registered, try `node cli.mjs view organ:beat --motion play --panel sections`. The MCP client can issue `atlas_control` actions `pause`, `step` and `play` between reads. The [skill](skills/human-atlas/SKILL.md) documents all three studies and the frozen tissue comparison. Agent retrieval remains offline without the full checkout.

## Matched scans

Read model samples for organ:cine-heart and organ:ct-breath. The optional viewer can display the original grayscale signal, tissue masks, three planes and enlarged sections. Galazis et al. [Aladdin 2024](https://doi.org/10.5281/zenodo.13645121), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Hugo et al. [Data from 4D Lung Imaging of NSCLC Patients, v2, 2016](https://doi.org/10.7937/K9/TCIA.2016.ELN8YGLE), The Cancer Imaging Archive, [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Metadata and label volumes are derived from one case of each. Original images live outside the plugin in the atlas checkout.

Use `atlas_signals` with `{"id":"organ:gait","metric":"knee_angle_r","frame":33}` for the fitted right knee angle. The separate `index/signals.json.gz` includes extracts from OpenSim's [Moco walking example](https://github.com/opensim-org/opensim-core/tree/7e60ab548bd77562a78d1fdac1447a7bec64c17f/OpenSim/Examples/Moco/example3DWalking) under [Apache 2.0](LICENSE-opensim.txt) with original [NOTICE](NOTICE), and CC BY 4.0 summaries derived from [Wang](https://doi.org/10.5281/zenodo.14826188), [Haghighat Ghahfarokhi](https://doi.org/10.5281/zenodo.23161312) and [Kist et al.](https://doi.org/10.1038/s41598-021-93149-0). Retain attribution, units, method and caveats.

The signal index also contains derived series from [OpenSim running](https://github.com/opensim-org/opensim-core/tree/7e60ab548bd77562a78d1fdac1447a7bec64c17f/Applications/CMC/tests/resources) and [OpenCap squat](https://github.com/opencap-org/opencap-processing/tree/72b5416bf6172fe3d9b42b01e1a02252362b20fc/Moco) with [Apache 2.0 terms](LICENSE-opencap.md) and fixed-window brightness derived from [Suleiman et al. Video S1](https://doi.org/10.3390/jcm12196325) under CC BY 4.0. Mask measurements and labels derive from [Wasserthal, TotalSegmentator 2.0.1](https://doi.org/10.5281/zenodo.10047292) under CC BY 4.0. No surgical images are embedded in the plugin.

[Tourbier and Hagmann, 2021](https://doi.org/10.5281/zenodo.5790821) and [Padidela et al., 2020](https://doi.org/10.1186/s13023-020-01483-9) supply the brain MRI label metadata and airway example under CC BY 4.0. The plugin contains atlas-derived mask measurements, frame matches and luma. Image mask assignment is automated. Clinical recordings need explicit opt-in in the viewer.

The four pupillometry traces are a subset of [MEYELens](https://doi.org/10.5281/zenodo.18429496) by Vecchieschi, Mazziotti, Benedetto and Ingenito, CC BY 4.0. Times are relative to the first sample and original images are omitted.

For supported scans and cryosections, `atlas_view` can sample a visible mask with `voxel: "label"`, report display gray or photographic RGB and measure distance from a second location. Input coordinates index this individual study's grid. The installed plugin requires a registered checkout for viewer requests.

The `sio-set-` views assemble same-donor VOXEL-MAN structures from the previously credited CC BY 4.0 labels. The 16 sets reuse the original 169 models. Each surface can occur in several views. The plugin indexes groupings and control IDs.

Walking, running and squatting expose 991 signals altogether, including 365 position and marker comparison channels derived from their existing ground-frame samples. Marker comparisons are available only in walking. `atlas_view` accepts the `trail` layer.

## Whole organs and shoulder motion

Nine `scan:` records describe whole-organ HiP-CT scans from the [Human Organ Atlas](https://doi.org/10.1126/sciadv.adz2240), CC BY 4.0. Each record names its donor and dataset DOI. With a registered checkout, `node cli.mjs view scan:heart-s-20-28 --axis y --cut 50` opens the scan cut in 3D. The plugin holds metadata only.

Five shoulder studies hold 40 signals calculated from bone positions by [Aliaj, Henninger, Sulkar and Kolz](https://doi.org/10.5281/zenodo.7542486), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Signals include arm elevation, shoulder blade rotation and the closest bone distance.
