# HRA release used by the atlas, against the newest one

Read on 2026-12-18 from the public GitHub repository `hubmapconsortium/hra-kg` (commit `7950003`, dated 2026-12-16), folder `digital-objects/`. Only files kept in git were read: version lists, `metadata.yaml`, `raw.manifest.csv` and the crosswalk tables. The models and drawings themselves are stored outside git and were **not** downloaded or opened. The atlas data was **not** changed by this comparison.

> Update 2026-12-18: the atlas has since been rebuilt from v2.6. This page keeps the comparison as it was made before the rebuild, so "the atlas" below means the earlier v2.0 build.

## Which release the atlas uses

The atlas is built from `hubmapconsortium/ccf-releases`, folder `v2.0`. That repository stops at v2.0 (its last commit is from June 2024). The `hra-kg` collection list for HRA v2.0 (dated 2023-12-15) names the same object versions the atlas shows, so the two agree.

The newest collection in `hra-kg` is **HRA v2.6, dated 2026-12-15**. Releases v2.1 to v2.5 lie between.

## Object versions

| Object | In the atlas (HRA v2.0) | Newest (HRA v2.6) |
|---|---|---|
| Whole body, male | v1.5, 2023-12-15, 154 MB | v1.10, 2026-06-15, 242 MB |
| Whole body, female | v1.5, 2023-12-15 | v1.10, 2026-06-15, 375 MB |
| Table that names the 3D parts (3D crosswalk) | v1.5 | v1.11, 2026-12-15 |
| Table that names the cells in the drawings (2D crosswalk) | v1.3 | v1.7, 2026-12-15 |
| Kidney nephron drawing | v1.2 | v1.3, 2026-06-15 |
| Other seven kidney drawings | v1.1 or v1.2 | v1.3 to v1.5 |
| 3D reference organ objects in the collection | 68 | 84 |
| 2D tissue-unit objects in the collection | 23 | 28 |
| 3D tissue unit | none | `3d-ftu/glomerulus` v1.0, new |

## What is new in v2.6

- **3D organ objects not in v2.0** (by object name): adipose tissue, epiploic appendage of transverse colon, intervertebral disk, mouth, omentum, renal pelvis (left and right) for both sexes; manubrium and sternum for the female body.
- **2D drawings not in v2.0:** four of the mouth (gingival attachment, parotid, sublingual and submandibular gland), endocrine pancreas, exocrine pancreas, placenta chorionic terminal villus, skin hair follicle. The three v2.0 pancreas drawings (intercalated duct, islets of Langerhans, pancreatic acinus) are no longer in the collection list.
- **A 3D glomerulus** (the filtering unit of the kidney), one GLB file of 150 MB, CC BY 4.0, dated 2026-06-15. Its description and citation fields still read "TODO" in the source. It has no crosswalk file in git, so which cell types it names is unknown here.
- **Object types the atlas does not use:** cell-type annotation crosswalks, millitomes, more antibody panels and organ tables.

## What the newer tables would and would not fix

Counted by comparing the v1.5 and v1.11 3D crosswalk files, and the v1.3 and v1.7 2D crosswalk files.

**3D parts**

| | Male v1.5 | Male v1.11 | Female v1.5 | Female v1.11 |
|---|---|---|---|---|
| Rows | 740 | 1129 | 780 | 1166 |
| Rows with no label | 94 | 278 | 99 | 282 |
| Rows with no ontology id | 95 | 279 | 99 | 286 |
| Rows with an FMA id | 246 | 293 | 278 | 328 |
| Rows with an Uberon id | 399 | 557 | 403 | 552 |

- Of the node names in the old table, 738 of 740 (male) and 770 of 780 (female) are still in the new one. For those rows **no label and no id was added**, and no FMA id was replaced by an Uberon id.
- The only id change in shared rows: the two malformed female ids (`FMA64019`, knee meniscus) are corrected to `FMA:64019`.
- The new table has about 390 more rows per sex. The share of rows without a label is higher than before, so a rebuild would add parts but would not close the label gap that `tests/check-data.mjs` counts.

**2D tissue cell types**

- Rows: 3742 in v1.3, 12653 in v1.7. Cell-type groups: 147, then 257.
- Of the 8 table rows that match nothing in the atlas's drawings: `Distal_Convulated_Tubule` is now spelled `Distal_Convoluted_Tubule`, and `Medullary_Thymocytes` is gone from the table. The other six are spelled as before (`Macula_Densa`, `Hepatic_Progenitor_Cell`, `Vascular_Smooth_Muscle_Cell`, `Double_Positive_Alpha_Beta_Thymocyte`, `T_Cells`, pancreas `intercalated_duct` now `Intercalated_duct`).
- Whether the newer drawings changed their own ids was not checked: the SVG files are not in git.

## What this means for the atlas

- A rebuild from v2.6 would add organs and tissue drawings and fix a few spellings. It would not add labels or definitions to the parts that lack them now.
- The 3D glomerulus is the first open HRA object that could sit between the kidney model and the nephron drawing. Before it is used: download it, read what its nodes are called, find the table that names them, and state how it relates to the body model (it is a model of a tissue unit, not a piece cut from the same donor, unless its source says otherwise).
- **Rebuilt on 2026-12-18.** The atlas data now comes from v2.6; the tables above describe what changed against the v2.0 build. Counts after the rebuild: `data/PROVENANCE.md` and `node tests/check-data.mjs`.
