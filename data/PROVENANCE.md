# Provenance of data/

Built on 2026-12-18 with `pipeline/` (glTF-Transform 4.5.1, draco3dgltf 1.5.9, yaml 2.6.1). The block below is written by `pipeline/write-credits.mjs` from the catalogs; do not edit it by hand.

## Upstream files and build results

<!-- generated:build -->
Release v2.6, as listed in https://github.com/hubmapconsortium/hra-kg at commit `7950003fff8a837f252551eb777055cfd8186e6d`, fetched 2026-12-18 by `pipeline/fetch-hra.mjs`, which checks every file against the size and SHA-256 in the release's own manifest. Checksums of all 172 files read from 112 HRA objects are in `catalog/hra-sources.json`.

| Upstream file | From | SHA-256 | Bytes |
|---|---|---|---|
| `2d-ftu/asct-b-2d-models-crosswalk/v1.7/raw/asct-b-2d-models-crosswalk.csv` | hra-kg git | `aa4e61d1f9ced63feb7b833f54313938ed5aef423d2ea141cf48ea4b9f886839` | 4,922,212 |
| `ref-organ/united-female/v1.10/raw/3d-vh-f-united.glb` | HRA open-data storage | `95f0c3d2f918582608692ca1139e8bdb18c147a16470e9ee9af8b276bd77c422` | 374,505,632 |
| `ref-organ/united-male/v1.10/raw/3d-vh-m-united.glb` | HRA open-data storage | `fae3ac193835e9e24cd13a0d0f11e6788183b290b0691b9b83ec81d907d94581` | 241,633,636 |
| `ref-organ/asct-b-3d-models-crosswalk/v1.11/raw/VH_F_asct-b-3d-models-crosswalk.csv` | hra-kg git | `8593f6f927e5bdc63baae1f7ca361f414d9cfc9b9b250f1e41d3bc81d88da923` | 170,883 |
| `ref-organ/asct-b-3d-models-crosswalk/v1.11/raw/VH_M_asct-b-3d-models-crosswalk.csv` | hra-kg git | `34d0dc07577e854f844ec10b46259a9839c3b67926ce7a615999ed7621e34412` | 162,560 |
| `ref-organ/asct-b-3d-models-crosswalk/v1.11/raw/asct-b-3d-models-crosswalk.csv` | hra-kg git | `af693d268cea4b399a7fc9362a5afd9bab3e83247e0bb61a18f40b8b64ae62b9` | 332,145 |

Body models, male (1,129 parts, 6,881,494 triangles, largest position rounding step 0.1114 mm):

| File | Root node | Meshes | Triangles | Bytes | SHA-256 |
|---|---|---|---|---|---|
| `body/male/integumentary-system.glb` | VH_M_integumentary_system | 4 | 833,096 | 1,050,364 | `79a2192fe3181a9d…` |
| `body/male/nervous-system.glb` | VH_M_nervous_system | 363 | 1,423,986 | 5,792,296 | `0d4bb9fb57b58166…` |
| `body/male/muscular-system.glb` | VH_M_muscular_system | 27 | 110,473 | 445,696 | `3e5a9585d15eba1d…` |
| `body/male/male-reproductive-system.glb` | VH_M_male_reproductive_system | 18 | 224,676 | 497,764 | `eb4a92d337ac45a0…` |
| `body/male/digestive-system.glb` | VH_M_digestive_system | 85 | 2,179,764 | 4,494,984 | `efa2f08cb7d5860d…` |
| `body/male/urinary-system.glb` | VH_M_urinary_system | 81 | 241,845 | 747,976 | `24351c9392ce635c…` |
| `body/male/circulatory-system.glb` | VH_M_circulatory_system | 120 | 580,657 | 1,752,964 | `8b5e31627f113da6…` |
| `body/male/respiratory-system.glb` | VH_M_respiratory_system | 72 | 288,068 | 1,002,884 | `50f0bb6fef50c12f…` |
| `body/male/lymphatic-system.glb` | VH_M_lymphatic_system | 14 | 274,265 | 826,416 | `f4184b4f8615d92d…` |
| `body/male/skeletal-system.glb` | VH_M_skeletal_system | 134 | 724,664 | 2,466,180 | `bf510a0d99417b68…` |

Body models, female (1,160 parts, 7,756,626 triangles, largest position rounding step 0.1244 mm):

| File | Root node | Meshes | Triangles | Bytes | SHA-256 |
|---|---|---|---|---|---|
| `body/female/integumentary-system.glb` | VH_F_integumentary_system | 20 | 1,135,865 | 2,774,304 | `bc0330f11f908aa7…` |
| `body/female/nervous-system.glb` | VH_F_nervous_system | 362 | 1,696,540 | 6,295,572 | `85f8f64b90f31113…` |
| `body/female/muscular-system.glb` | VH_F_muscular_system | 16 | 110,716 | 415,948 | `202fa3a62dd29699…` |
| `body/female/reproductive-system.glb` | VH_F_reproductive_system | 46 | 350,802 | 871,200 | `fa26eabe3a5770d5…` |
| `body/female/digestive-system.glb` | VH_F_digestive_system | 84 | 1,926,562 | 5,141,764 | `663fd8b2775b5c78…` |
| `body/female/urinary-system.glb` | VH_F_urinary_system | 87 | 258,496 | 760,072 | `3d2280df484cabc4…` |
| `body/female/circulatory-system.glb` | VH_F_circulatory_system | 124 | 480,128 | 1,539,724 | `b08bf417176a7d59…` |
| `body/female/respiratory-system.glb` | VH_F_respiratory_system | 70 | 376,173 | 1,964,228 | `cdb69a6985ab8c09…` |
| `body/female/lymphatic-system.glb` | VH_F_lymphatic_system | 14 | 267,071 | 807,684 | `6b29f45e52ceec7f…` |
| `body/female/skeletal-system.glb` | VH_F_skeletal_system | 81 | 1,102,345 | 3,665,564 | `ef59f0d72f9b89fd…` |
| `body/female/lower-limb.glb` | VH_F_lower_limb | 52 | 51,928 | 186,976 | `79328a3a0800efe4…` |

Tissue illustrations: byte-identical copies of 27 upstream SVG files. 248 table rows: 206 matched by exact name, 42 by letter case only, 0 unmatched. The table also names drawings the release does not hold: `2d-ftu-pancreas-intercalated-duct` (33 rows), `2d-ftu-pancreas-pancreatic-acinus` (25 rows).

Catalogs: `organs.json` 85 organ files joined to 83 HRA objects; `terms.json` 743 terms, 719 with a definition. Female table rows with no part in the model: `VH_F_pubis`, `VH_F_pubis_spongy_bone`, `VH_F_pubis_compact_bone`, `VH_F_ischium`, `VH_F_ischium_compact_bone`, `VH_F_ischium_spongy_bone`.
BodyParts3D body (953 parts, 26,317,506 triangles, largest position rounding step 0.101 mm), built by `pipeline/build-bp3d.mjs` from BodyParts3D 3.0 (2011-09-15), set BodyParts3D_3.0_obj_95: the set the source publishes with "polygon reduction rate 95%". Read from https://github.com/Kevin-Mattheus-Moerman/BodyParts3D at commit `2c83c698788cff57f6317bddcf712e7acfbea7d8`, folder `assets/BodyParts3D_data` (meshes converted from OBJ to binary STL by the owner of that repository): 934 STL files, 1,315,953,756 bytes; each file's SHA-256 is in `catalog/bp3d-files.json`, and the SHA-256 of that list (lines of "checksum, two spaces, file name") is `43a6862c6781a33954607cb2f0c64d688727097b112fc8a5c82e6f80bce5c128`. Tables read: `parts_list_e.txt` (`824a34ed939a5337…`), `conventional_part_of.txt` (`5eabf78c3b4eb3d4…`). 34 source triangles have two identical corners; the codec drops them and the catalog counts them per group and per part.

| File | Group | Shown at first | Parts | Triangles | Zero-area, dropped | Bytes | SHA-256 |
|---|---|---|---|---|---|---|---|
| `body/bp3d/alimentary-system.glb` | alimentary system | yes | 13 | 316,656 | 0 | 545,444 | `804efa5f86f4685a…` |
| `body/bp3d/cardiovascular-system.glb` | cardiovascular system | yes | 65 | 756,682 | 0 | 1,311,252 | `8e24ae2bce142555…` |
| `body/bp3d/endocrine-system.glb` | endocrine system | yes | 3 | 34,714 | 0 | 67,752 | `7d1dce55ca1da7c8…` |
| `body/bp3d/genital-system.glb` | genital system | yes | 10 | 19,838 | 0 | 49,052 | `7bf65119ec8949bc…` |
| `body/bp3d/integumentary-system.glb` | integumentary system | no | 4 | 1,708,006 | 0 | 2,228,336 | `da0ed9c269a67962…` |
| `body/bp3d/lymphoid-system.glb` | lymphoid system | yes | 3 | 87,228 | 0 | 158,588 | `a0c8ef823cf5a36b…` |
| `body/bp3d/muscular-system-head.glb` | muscular system: head | no | 33 | 1,146,804 | 0 | 1,898,792 | `72bfd31e7c3f8af1…` |
| `body/bp3d/muscular-system-lower-limb.glb` | muscular system: lower limb | no | 120 | 4,382,262 | 0 | 7,055,884 | `599dce0b79ec6d92…` |
| `body/bp3d/muscular-system-neck.glb` | muscular system: neck | no | 40 | 603,828 | 0 | 1,151,980 | `0480e2cf40c91958…` |
| `body/bp3d/muscular-system-several-regions.glb` | muscular system: several regions | no | 86 | 3,829,412 | 2 | 6,288,516 | `a447a01a150e1491…` |
| `body/bp3d/muscular-system-trunk.glb` | muscular system: trunk | no | 31 | 5,267,126 | 24 | 7,821,240 | `e1a1965a74a03b46…` |
| `body/bp3d/muscular-system-upper-limb.glb` | muscular system: upper limb | no | 104 | 2,604,262 | 0 | 4,548,184 | `d6f1bbd4b7c0ed1d…` |
| `body/bp3d/nervous-system.glb` | nervous system | yes | 96 | 2,019,492 | 8 | 3,360,712 | `8ffe7f5954608500…` |
| `body/bp3d/respiratory-system.glb` | respiratory system | yes | 9 | 363,880 | 0 | 613,324 | `40205b883e30972f…` |
| `body/bp3d/sense-organ-system.glb` | sense organ system | yes | 1 | 23,714 | 0 | 38,980 | `52eba631c8a94b79…` |
| `body/bp3d/several-systems.glb` | parts listed under several systems | yes | 70 | 792,514 | 0 | 1,486,912 | `6b2f32ad2e6be1ac…` |
| `body/bp3d/skeletal-system.glb` | skeletal system | yes | 240 | 2,323,698 | 0 | 4,235,540 | `0579a8ee6ee47aa0…` |
| `body/bp3d/urinary-system.glb` | urinary system | yes | 6 | 37,390 | 0 | 74,656 | `718003b5f9d46f5d…` |

Measured scan pieces, built by `pipeline/build-scan.mjs` from the Human Organ Atlas (ESRF), read 2026-12-18. Each piece is a box of voxels read from one resolution level of a public N5 store, not resampled; 16-bit values are mapped to 8 bits through the display window the source's own viewer link uses.

| File | Dataset DOI | Store and level | Box origin, size (voxels) | Voxel | Window | Clipped low, high | Source blocks | SHA-256 of source blocks | Bytes | SHA-256 |
|---|---|---|---|---|---|---|---|---|---|---|
| `scan/kidney-s-20-28-whole.u8` | 10.15151/ESRF-DC-2008212555 | `S-20-28/kidney/25.0um_complete-organ_bm05/` s4 | 0, 0, 0; 189 × 131 × 278 | 400 µm | 27255 to 40416 | 0.0%, 0.3% | 12 | `8a79d4b1bed29a83…` | 6,883,002 | `885c578170b48944…` |
| `scan/kidney-s-20-28-voi04-10um.u8` | 10.15151/ESRF-DC-2191835557 | `S-20-28/kidney/2.5um_VOI-04_bm05/` s2 | 384, 384, 512; 256 × 256 × 256 | 10 µm | 11205 to 24218 | 0.0%, 0.2% | 8 | `139f8df35f4e5d26…` | 16,777,216 | `128f6be4d05176f2…` |
| `scan/kidney-s-20-28-voi04-2.5um.u8` | 10.15151/ESRF-DC-2191835557 | `S-20-28/kidney/2.5um_VOI-04_bm05/` s0 | 1920, 1920, 2432; 256 × 256 × 256 | 2.5 µm | 11205 to 24218 | 0.0%, 1.8% | 8 | `f67edd268ad0e9fd…` | 16,777,216 | `0618a4b56bcb37ea…` |

Whole-organ scans, built by `pipeline/build-organ-scans.py` from the Human Organ Atlas (ESRF). Each file is one box of voxels from one of the source's own resolution levels, not resampled. 16-bit values are mapped to 8 bits over a range taken from percentiles of the box. The files hold differences along x, compressed with gzip. Undoing both steps restores the 8-bit values that the raw SHA-256 describes. Donor and scan fields come from the source's metadata files at revision `07096df811f21f973056d978f56e9c29b8e1149b`; each metadata file's SHA-256 is in `catalog/organ-scans.json`.

| File | Dataset DOI | Store and level | Box origin, size (voxels) | Voxel | Window | Below, above window | SHA-256 of 16-bit box | Raw SHA-256 | Bytes | SHA-256 |
|---|---|---|---|---|---|---|---|---|---|---|
| `scan/brain-ladaf-2021-17.u8d.gz` | 10.15151/ESRF-DC-2313098569 | `n5: LADAF-2021-17/brain/42.4um_complete-organ_bm18/` level 3 | 0, 8, 0; 402 × 384 × 485 | 339.2 µm | 3949 to 8021 | 29.3%, 0.1% | `8aa4c49357423bfb…` | `560e97ca36c43484…` | 38,099,763 | `948a5e38a5cd7187…` |
| `scan/heart-s-20-28.u8d.gz` | 10.15151/ESRF-DC-2313098601 | `n5: S-20-28/heart/41.84um_complete-organ_bm18/` level 3 | 72, 40, 0; 344 × 364 × 480 | 334.72 µm | 25911 to 27271 | 9.9%, 1.2% | `6c4f660fd901ca07…` | `0a7aa1d12c9d31ba…` | 42,636,466 | `7ee893cdcd9ef0a2…` |
| `scan/lung-ladaf-2020-27.u8d.gz` | 10.15151/ESRF-DC-2217843080 | `zarr: LADAF-2020-27/lung-right/19.61um_complete-organ_bm18.ome.zarr/` level 5 | 0, 0, 0; 239 × 239 × 314 | 627.52 µm | 23695 to 24202 | 5.0%, 5.0% | `df603247820bd682…` | `9502445c974e5f81…` | 12,212,254 | `8666ea744d9c0f46…` |
| `scan/liver-ladaf-2020-27.u8d.gz` | 10.15151/ESRF-DC-2217843064 | `n5: LADAF-2020-27/liver/25.25um_complete-organ_bm05/` level 4 | 0, 44, 4; 357 × 282 × 399 | 404 µm | 13403 to 20542 | 45.0%, 0.1% | `cce62b6f72478df1…` | `109a0df9306444af…` | 15,400,376 | `1fe4c7ab9f4e016e…` |
| `scan/spleen-ladaf-2022-16.u8d.gz` | 10.15151/ESRF-DC-2222697498 | `n5: LADAF-2022-16/spleen/15.75um_complete-organ_bm18/` level 4 | 0, 0, 0; 385 × 268 × 556 | 252 µm | 34828 to 43722 | 50.0%, 0.1% | `e9f2014633e9d4f9…` | `598a85d3fa42a9ff…` | 22,925,887 | `42045c17604ec062…` |
| `scan/testis-ladaf-2021-17.u8d.gz` | 10.15151/ESRF-DC-2222689456 | `n5: LADAF-2021-17/testis-1/9.595um_complete-organ_bm18/` level 4 | 0, 0, 0; 425 × 287 × 210 | 153.52 µm | 1454 to 2614 | 39.7%, 5.0% | `6d668ae72f75cde8…` | `a575411947010d34…` | 11,808,950 | `8128f65ff06e9695…` |
| `scan/uterus-aumc-005.u8d.gz` | 10.15151/ESRF-DC-2212115072 | `n5: AUMC-005/uterus/20.026um_complete-organ_bm18/` level 4 | 0, 0, 0; 208 × 266 × 312 | 320.416 µm | 23960 to 33826 | 60.0%, 0.1% | `e9d4f302e7ed6018…` | `0acfea313d04e028…` | 6,463,263 | `e352c07d86a28281…` |
| `scan/placenta-mr-1.u8d.gz` | 10.15151/ESRF-DC-2311938115 | `zarr: MR-1/placenta/19.19um_overview_bm18.ome.zarr/` level 5 | 0, 0, 0; 200 × 172 × 251 | 614.08 µm | 43273 to 46955 | 10.0%, 1.8% | `73bb191b7ca390d0…` | `902821dfb9342325…` | 5,918,555 | `a526b11e0d105a1c…` |
| `scan/eye-ladaf-2024-39.u8d.gz` | 10.15151/ESRF-DC-2378105380 | `zarr3: LADAF-2024-39/eye-left/4.234um_complete-organ_bm18.ome.zarr/` level 5 | 0, 0, 0; 216 × 215 × 200 | 135.488 µm | 19008 to 27819 | 1.6%, 1.2% | `3883717c32e1bdb2…` | `5031814489061b7b…` | 5,680,266 | `bcc42fe4c15d149e…` |
<!-- /generated -->

Ontologies:

| Upstream file | From | Version |
|---|---|---|
| `src/ontology/uberon-edit.obo` | github.com/obophenotype/uberon | commit c2b056ad (2026-12-05) |
| `cl.obo` | github.com/obophenotype/cell-ontology | commit f96c2805, data-version releases/2026-11-13 |

## What was changed

**Body models (`body/`)**

- Each whole-body model was split into one GLB per organ system (the first level under the model root). Node names and hierarchy are unchanged.
- Vertices welded; geometry compressed with Draco (edgebreaker; positions 14 bits per mesh bounding box, normals 10 bits).
- **No simplification.** Triangle counts equal the source.
- Removed vertex attributes: COLOR_0, TEXCOORD_0, TANGENT (the models have no textures). Whether COLOR_0 carried any information beyond white was not checked. Material base colours, opacity and roughness are kept.
- Units metres, +Y up, as in the source.

**BodyParts3D body (`body/bp3d/`)**

- Read from binary STL files, a conversion of the source's OBJ files made by the owner of the GitHub copy. The files were not compared with the archive's own download.
- Corners with identical coordinates merged (STL repeats every corner). No other welding, no simplification.
- Coordinates turned from the source's frame (millimetres; +x left, +y back, +z up, as drawn in the copy's `coordinate_system.png`) into the atlas frame (metres; +x left, +y up, +z front): (x, y, z) becomes (x, z, -y) / 1000. This is a rotation and a change of unit; shape and proportion are unchanged.
- Compressed with Draco (edgebreaker; positions 14 bits per part bounding box). The files carry no normals; none are stored, and the viewer shades each triangle flat.
- The codec drops triangles that have two identical corners. There are 34 in the source; the build stops if any other triangle is lost, and the catalog counts them per group (`zeroAreaTrianglesDropped`) and per part (`z`).
- STL carries no colour. Each group gets a display colour chosen by this project (`color` in the catalog).
- Names are the source's English names (`parts_list_e.txt`). Ids of the form FMA plus digits are written as `FMA:` plus digits; other ids (the source's own `BP` ids and ids ending in `nsn`) get no ontology id.
- Grouping uses only the source's `conventional_part_of.txt`: a part goes to the one system the table puts it under; parts under several systems form their own group. Two entries directly under "human body" are not systems and are not used for this: "cardinal body part" (the tree of body regions) and "set of immaterial anatomical entities". The muscular system is split by the table's body regions because of its size; the entries "muscle of upper limb" and "muscle of lower limb" are counted as that limb.
- The body is not placed relative to the HuBMAP donors. It keeps its own origin.

**Tissue illustrations (`tissue/`)**: byte-identical copies.

**Kidney cell markers (`catalog/markers.json`)**

- Source: HRA v2.6 table `asct-b/kidney/v1.9/raw/asct-b-vh-kidney.csv` (doi:10.48539/HBM743.MJQV.789, CC BY 4.0), SHA-256 `0f3a4537c2ea3b7ee3e57a75b44dc74e3517679e0424b8fac520745c988ffc7c`, the value in the release manifest.
- Regrouped by cell type (the last filled cell-type column of a row). Symbols, names, ids and reference DOIs are copied; a cell type in several rows gets the union in table order, and every row is kept. Three rows have no Cell Ontology id and are left out (counted in the file).
- Four entries in `catalog/molecules.json` (`set: marker`) are measured human structures of marker proteins. For each, the HGNC id in the table, the UniProt accession in the HGNC record and the accession on the RCSB entry page were read and agree (2026-12-18). Chosen by hand from the markers of cell types in the kidney drawings; markers without such an entry were not searched exhaustively.

**Measured scan pieces (`scan/`)**

- Source: Human Organ Atlas, HiP-CT scans of the kidney of body donor S-20-28 made at ESRF beamline BM05: the complete organ at 25 µm (doi:10.15151/ESRF-DC-2008212555) and the zoom VOI-04 at 2.5 µm (doi:10.15151/ESRF-DC-2191835557). CC BY 4.0, as stated on both dataset pages (read 2026-12-18).
- Read from the public N5 stores that the dataset pages give to their own viewer. Whole 128-voxel blocks of one resolution level were read and a fixed box of voxels kept. **Cropping:** only the whole-organ piece is a complete level (the source's own 16-times reduced level, 400 µm voxels); the two zoom pieces are 256-voxel cubes cut from the centre of the zoom volume. Box origin and size are in `catalog/scans.json` and in the table above.
- No resampling, smoothing or segmentation. The resolution levels are the source's own.
- Values: 16-bit intensities mapped linearly to 8 bits through the display window found in the viewer link on the dataset page; values outside the window are clipped. The window, the source value range of the piece and the share of clipped voxels are recorded per piece.
- Layout of a `.u8` file: one byte per voxel, x fastest, then y, then z, no header.
- The source publishes a transform that places the whole-organ scan in the space of the zoom. It is stored unchanged in `catalog/scans.json` (`publishedTransform`) and **not used**: its convention was not verified, so the atlas draws no box showing where the zoom lies in the whole kidney. The 2.5 µm piece is cut from the same volume as the 10 µm piece, so its place inside that piece is known exactly (`within`).
- Donor facts (age, sex, medical information), sample and preparation text are copied from the dataset pages.

**Catalogs (`catalog/`)**

- `body-<sex>.json`: node tree of the model joined with that donor's part table (label, ontology id, single-organ file, and whether the table calls the part a mesh, a surface or a grouping).
- `organs.json`: description, creators, reviewers, DOI, license and citation copied from each HRA object's `metadata.yaml`.
- `tissue.json`: the illustrations with their cell types from the 2D table.
- `terms.json`: ontology terms found in Uberon and Cell Ontology, copied unchanged. Of a term's synonyms only those marked `EXACT` are kept (1,198 on 409 terms); they feed the search and are shown as the ontology's, not as the source model's names. Terms reached through an FMA cross-reference carry no synonyms.
- `hra-sources.json`: every HRA object and file the build read, with version and checksum.

## Known gaps in the upstream data (nothing was patched)

Exact counts are printed by `node tests/check-data.mjs`.

- Parts without a label in the part table: 277 (male), 281 (female). Most are sub-structures of the Allen brain (about 180 per donor) and grouping nodes. The per-organ tables of the release were checked too: they label none of these parts.
- Ids with prefix `FMA:` come without a definition from HRA and from BodyParts3D, and FMA text is not bundled. Of the 1,214 FMA ids used (329 by the donor bodies), 182 are cross-referenced by exactly one live Uberon term (Uberon's own `xref` lines); for those, `terms.json` stores that Uberon term's name and definition under the FMA id with `via` naming the Uberon term, and the app says whose text it is and when the source's label and the Uberon name differ. The other 1,032 FMA ids stay without a definition (307 of them used by the donor bodies).
- `UBERON:0010140` (one male part) is not a term in the bundled Uberon file.
- Organ file names the part table uses that have no object in the release (for example gallbladder, vagina, vertebrae, knee ligaments): the app credits the whole-body model for those parts and says so.
- One row per donor table has a name and nothing else (`VH_M_vertebral_column`, `VH_F_vertebra`).
- 2D table against SVG: every table row carries `match` in `tissue.json`. `exact`: the group or at least one of its cells is an id in the drawing, letter for letter. `case-only`: the names differ in letter case alone; both spellings are stored in `caseOnly`, and the app highlights these and says so. `none`: nothing in the drawing carries the name; the app does not highlight such a row and shows why. Counts per row: `count` (table), `inSvg` (found by exact name), `groupInSvg`.

## Local coordinate records and display previews

[The molecule manifest](catalog/molecule-files.json) identifies the twelve unmodified RCSB PDB downloads, fetch dates, byte counts and SHA-256 revisions. See the respective [entry citations](catalog/molecules.json). The app uses serials within each deposited model. Distances are Euclidean distances in its coordinate system. The synthetic 1BNA example remains separate. No new assignment of tissue or donor is implied.

[The preview manifest](catalog/previews.json) maps each WebP to exact SHA-256 inputs and output. The script `pipeline/build-previews.mjs` fits each of 27 original HRA SVGs on a 480 × 280 background and renders the three reference views independently with the app's default visibility and colors at 510 × 1080. These lossy derivatives are for navigation only. No shape is inferred. HRA previews retain CC BY 4.0 and the BodyParts3D preview retains CC BY-SA 2.1 Japan. The projection viewer computes a maximum over nearest sampled, windowed scan voxels on each orthographic ray. The optional depth control clips in the file's Y axis. No new scan is stored.

## Imaging and recorded physiology

The [field manifest](catalog/field.json) identifies 42 upstream inputs and 76 output files with exact byte counts, SHA-256, URLs, byte ranges when applicable, and transformation records. [The builder](../pipeline/build-field.py) preserves voxel order within each reoriented grid. Combined X, Y, Z dimensions follow the manifest. Linear offset equals `x + width × (y + height × z)`. Segmentation masks are binary uint8, compressed with gzip, independently verified against the corresponding grid. A starting voxel marked `at` is a navigation convenience chosen from each mask. It carries no anatomical landmark meaning.

- **CT** comes from TotalSegmentator v2 case s0768. The fetcher reads the central directory and relevant ZIP64 byte range. The builder verifies member names, size, CRC and NIfTI grid agreement. The display covers 219 × 174 × 258 voxels in closest canonical order. Intensities clip at −1000 and 1000 and map linearly to 0–255. The 66 nonempty labels remain separate from intensities. Header units are unspecified. View widths and pitch retain file units.
- **T1 MRI** is a central excerpt of UCLA LA5c R1.0.5. Closest canonical file slices [28,148), [48,188), [100,200) are stored with their adjusted affine. The 120 × 140 × 100 view is partial. Its pitch is 1 mm. Values are rounded to 8 bits over [0,435]. No original header text or facial surface model is distributed.
- **FIB-SEM** uses Janelia COSEM jrc_hela-2, recon-1, intensity level s0 and groundtruth crop1 s1 for mito and er. Zarr coordinates here are Z,Y,X. The global origin [598,417,6530] equals the mask translation in voxels [598,225,6466] plus [0,192,64]. Each crop is [64,192,192] at [5.24,4,4] nm. The builder checks the transforms and excludes unknown value 255 from the labels. It merges nonzero instance IDs by class. The images and masks are transposed into the atlas file convention without resampling.
- **Section and 3D rendering** use file axes. Crosshairs are zero-based. The CT and MR letters follow closest canonical RAS directions, with residual obliquity in the recorded affine. A section bar uses displayed width divided by the physical or file-unit extent of the horizontal axis. Projection takes the maximum sampled display intensity. The separate 3D mask view generates faces at foreground/background transitions and merges coplanar runs. Array boundaries close the field of view. Every marked voxel contributes its own pitch-scaled volume. No subvoxel contours or unlabeled structures are inferred.
- **Immunohistochemistry** uses three unchanged HPA JPEGs for AQP2, INS and HBB. The original antibody, tissue and image links live in the manifest. The 192-pixel-wide WebP copies in [previews.json](catalog/previews.json) are for navigation. Circular thumbnails and the Learn cover crop only the presentation. The reader opens the complete original. Display zoom is relative to fit. No physical pixel pitch has been assigned.
- **Islet figure** uses the unmodified Fig. 1 JPEG from PMC7235089.1. Its multiple panels have their own scales, labels and participants. Colors in the elemental maps come from the publication.
- **ECG** uses PTB-XL 1.0.1, 00001_lr. The 24,000-byte waveform is unchanged. Each frame stores 12 signed 16-bit little-endian values in the lead order of the source header. The builder checks header gain, initial value and signed checksum modulo 65536 for each channel. Divide counts by 1000 for mV and the frame index by 100 for seconds. Playback moves the cursor over samples without physiological inference.

## Progressive body detail

[detail.json](catalog/detail.json) connects each of the 39 original GLBs to an overview GLB with hashes, bytes, license and counts before and after encoding. [build-lod.mjs](../pipeline/build-lod.mjs) simplifies each eligible primitive using meshoptimizer 0.24.0 and re-encodes with Draco. Target fraction 0.04, minimum target 100 triangles, simplifier error parameter 0.007. Small or constrained meshes can deviate substantially from that target. The nominal setting is not a certified physical error bound. Read decoded counts from `triangles`. The original models are unchanged.

The app preserves model names and upgrades selected groups to the original GLB for detailed inspection. Original dimensions are withheld while simplified geometry is active. BodyParts3D navigation GLBs remain inside `body/bp3d/` under their original share-alike terms. The locator projects the selected mesh box center using the default front preview camera. It is an approximate orientation aid.

## Regional model

[regional.json](catalog/regional.json) identifies the [pinned viewer release](https://github.com/musi27/live-anatomy-atlas/tree/a2b1f79ad94269ce78f7b10a36501644f874216e), archive hash, model version, input and output checksums and every omission. Upstream Blender export evaluated modifiers, triangulated and reduced heavy meshes. For the left upper limb it used a 38% target above 500 polygons and 50% above 300 for attachment patches. Other regions used 24% above 700 for bones, muscles and organs or 35% above 500 for other systems. The exporter used Draco. `pipeline/import-regional.py` removes 16 restricted or ambiguous objects and two helper curves, compacts GLB tables and removes their binary payloads. It preserves every retained compressed primitive. Output has 2,097,889 triangles in 2,695 model parts plus 96 left upper limb patches. The catalog's triangle count excludes the separate patches. Parts describe meshes, including branches and subdivisions.

The original [Z-Anatomy archive](https://github.com/Z-Anatomy/Models-of-human-anatomy/tree/4a317a3b751835be3f4dcbc5550d3b7cd2cb8e97) had SHA-256 `e029688545627bd0214b269e1063143abb580aad72b2c2445d6d8a9a0d9da736`. We compared world-space bounds for all retained objects with evaluated polygon surfaces in Blender 5.2.1 LTS. Across 2,791 objects the median maximum bound deviation was 0.035 mm, the 95th percentile 0.488 mm and the maximum 3.783 mm. Forty exceeded 1 mm. This checks coordinate integrity only. See [open issues](../research/further-research.md).

## Visible Human CT

[sections.json](catalog/sections.json) contains the Harvard Dataverse version and SHA-256 of every compressed output. [Female](sections/f-sources.json) and [male](sections/m-sources.json) indexes identify every original file by name, Harvard ID and published checksum in ascending z order. Source [10.7910/DVN/3JDZCT](https://doi.org/10.7910/DVN/3JDZCT), V1, CC0. The importer checks checksums, DICOM positions and orientation, pixel spacing, slope and intercept. It excludes header and administrative fields. Data are in DICOM LPS order at the spacing declared in the files.

Each native block holds up to 12 consecutive 512 × 512 sections, rescaled to HU, row-differenced as signed little-endian 16-bit values and gzip compressed. Integrate each row from zero modulo 65536 for the original signed intensities. No axial slices are invented. For navigation, sample every second or fourth axial image, average matching in-plane blocks and encode to a display byte using piecewise linear knots at −1024, −160, 240 and 2048 HU. The reduced grids are for display only. The readout uses the native voxel. Cases are independent of the 66-mask CT, MRI and four 3D references. Navigation waypoints point to approximate regions. The male study ends in the thighs, and the lateral field can cut through arms in both series.

Six unsuffixed regional meshes have an inferred side, recorded under `sideNotes` in the regional catalog. The conflicting jaw ligament pair is flagged. See [the source issues](../research/further-research.md). `python3 pipeline/audit-sections.py` independently decoded all native axial blocks and verified 780,926,976 stored voxel values against the original CT data.

## HuBMAP reference tables and checks

The [HRA knowledge graph](https://github.com/hubmapconsortium/hra-kg/tree/7950003fff8a837f252551eb777055cfd8186e6d/digital-objects) release v2.6 provides 37 ASCT+B tables and five crosswalks. `pipeline/fetch-reference.mjs` reads the pinned release inventory, checks every CSV and metadata file against the release manifest and stages them in the ignored cache. `pipeline/build-reference.mjs` confirms the license in each object and produces the following files.

- `catalog/reference.json` stores the release digest and a record per table including its original URL, version, DOI, author citation, metadata, input, manifest and output SHA-256. The CSV files and settings remain accessible at the pinned URLs. Every table has a CC BY 4.0 notice.
- `reference/*.json` preserves every populated field in each source data row, including references and free-text notes. The build trims surrounding whitespace, stores repeated terms once, omits empty fields and empty rows, keeps the header order and numbers logical CSV records from one. The source metadata block is represented by the release attribution and title. These are source statements, not independent confirmations.
- `catalog/gaps.json` lists unmatched identifiers from AS and CT columns, or names with missing or nonstandard identifiers. The digest is `gapsSha256` in the catalog. We compare exact uppercase namespace and numeric IDs with HRA and BodyParts3D surface nodes and HRA drawn CT groups. We retain different names per ID and an example record for each table. This does not resolve cross-ontology equivalences or assign geometry. The comparison excludes Z-Anatomy, which has no equivalent ID map.
- `catalog/evidence.json` resolves the dated assessments in `research/evidence.json` to sources in `research/sources.json` and to the pinned table records. It is an editorial dataset with claim-specific links and an AI review notice. Code links to [Humanoit at 29ef3b4](https://github.com/azakhary/humanoit/tree/29ef3b4d429ff6211194d36fe369158e784d0e1c) describe implementation. No Humanoit assets were imported.
- Layer lab loads existing regional files. It uses source region groups, selects opposite-side hands and feet only where the exact base name and stated side agree, and includes the corresponding calcaneal tendon from the same lower limb. No mirroring, deformation or registration. Identifiers containing question marks stay intact, with an unresolved display label.
- The separate offline agent index is built by `pipeline/build-agent.mjs`. Its file digests and source-specific reuse notes are in `plugins/human-atlas/index/manifest.json` and `plugins/human-atlas/README.md`. No raw DICOM data, unpublished studies or user paths are included.

## Independent specimen references

[The generated catalog](catalog/specimens.json) and [source credits](../ATTRIBUTION.md#isolated-organs-and-cardiac-studies) document every output in [specimens](specimens/). The inputs dictionary pins URLs, sizes, requested byte ranges and SHA-256. Individual model entries include source IDs, source label sets, names, triangle counts and output hashes. The pipeline retains original shapes and distinguishes measurements from derived surfaces, display aids and simulations.

- **VOXEL-MAN v1.** Read 774 TIFFs from labels1256 through labels2029 at 1 mm and the object labels workbook. Skip unclassified and marker rows. Use the union of the integer labels in each of 191 rows (317 values). The eight multi-part browse groups in build-specimens.py yield 169 models. GLBs contain surfaces. A separate lossless volume supplies photographic RGB and an optional 8-bit frozen CT for the same labels. Map the slice stack to display millimetres as (column − 286, 387 − zero-based stack index, row − 165). Empty padding closes the boundary. A label reaching a grid edge can be incomplete.
- **Rodero CT 01.** Read 01.vtk from 01.tar.gz. Extract faces appearing once within each tag among 2,477,866 tetrahedra, orient away from the opposite vertex and keep inter-domain boundaries. The 24 domains supply 409,900 triangles. The stage rotates X by −90° then Y by −30°. Valve planes and vessel inlets represent numerical boundaries. They cannot supply leaflet anatomy.
- **Duke PROMISE pm0027.** Ten NIfTI phases in 10% steps of the R–R interval. Use [labels 1–5](https://github.com/Project-MONAI/monai-physio/blob/e9ac83f1edbec787b2f6f242f2feade7cbc45e33/src/monai_physio/segment_heart_simpleware.py) for four chamber labels and myocardium. Omit the constructed exterior and inconsistently available vessels. Apply the volume affine, center on the first grid and orient left, superior, anterior. Full grid uses every voxel for extraction. Playback uses step two on each axis, switching phases every 160 ms at illustrative speed without warping. LV label volume equals voxel count times the absolute determinant of the affine linear component in cubic millimetres divided by 1,000. This is an automatic segmentation result.
- **Tautz mitral series.** Ten cases, three observers each, all open. Preserve original STL triangles, deduplicate exactly equal coordinates. STL has no prescribed physical units. No calibrated lengths or co-registration with other hearts.
- **Rodero HCM2 v1.1.0.** Read bytes 0–33554431 of HCM2_cycle_light.tar.zst and extract eight complete CSV members of cycle_843, each independently hashed. Retain simulated beat five at 3936–4919 ms inclusive. Record the 984 samples at 1 ms intervals for four valve fluxes in mL/s, open or closed states, chamber pressures in mmHg and volumes in mL. This is a CARP and CircAdapt simulation for hypertrophic cardiomyopathy. The chart has no patient or spatial correspondence with the other references.

Voxel surfaces use padded bounding boxes and marching cubes at 0.5. Vertices are divided by 1,000 and compressed with 18-bit Draco position quantization per mesh. Normals are calculated at display time with two neighbour averaging passes for voxel surfaces only. Separation translates meshes, with no scaling of individual parts. Tree grouping uses HRA and BodyParts3D parent pointers, or the filtered Z-Anatomy layer and first manifest region followed by name-based organ groupings. Those browse groups have no new geometry and make no claim of complete biological containment. Full BodyParts3D trees may use the recorded navigation models above. Selected smaller branches opened alone use originals.

## Functional studies and previews

The [evidence review](../research/functional-atlas.md) links the scientific basis, open tools, comparison limits and validation gaps. All derived data below retain their source terms. Numeric offsets and checksums are in the linked manifests.

| Outputs | Lineage and transform |
|---|---|
| [textures](textures/), [catalog](catalog/textures.json) | VOXEL-MAN v1, archive SHA-256 `b45f2f965b7ed6577b3ab78dd74eb0cab3d44a52c6e8c97dd80981747c56120b`. Use TIFF numbers 1256–2029 on each aligned grid. Retain only the same 317 source labels as the 191 mesh components. Store lossless RGB and separate 8-bit frozen CT bytes in identical voxel order. See [coordinates](../research/textures.md). |
| [cardiac-sections](cardiac-sections/), [catalog](catalog/cardiac-sections.json) | Duke 2026.07.1, same ten pm0027 NIfTI files as the gated heart above. Encode full-grid labels 1–5 as runs. The catalog records the input archive, frame checksums and display affine. [Methods](../research/cardiac-sections.md) |
| [respiration](respiration/), [catalog](catalog/respiration.json) | [4DMRI moving lung meshes v1.0.0](https://doi.org/10.5281/zenodo.5016294), MRI4 states 13–23. Transform physical coordinates to metres and omit unused grid points. Preserve connectivity and a common origin. The manifest records source ranges, VTK and GLB hashes. [Methods](../research/respiration.md) |
| [eye](eye/), [catalog](catalog/eye.json) | [gkaModelEye](https://github.com/gkaguirrelab/gkaModelEye/tree/15cabea5e050c5cded9a31bed64b9e66e74c2f93), human schematic model, sampled at 17 demands. The catalog records source hashes, profiles, ray bundles, per-GLB hashes and the [independent photograph](https://commons.wikimedia.org/wiki/File:030608_Pupil.jpg). Keep the [MIT notice](eye/LICENSE.md). [Methods](../research/eye.md) |
| [scan-previews](scan-previews/), [catalog](catalog/scan-previews.json) | Chrome renders nine WebP navigation pictures of the [whole-organ scans](../research/organ-scans.md) with the scan view's own code and records the scan digest, pose and display level. See [render-scan-previews.mjs](../pipeline/render-scan-previews.mjs). Shading and antialiasing are display choices. CC BY 4.0. |
| [organ-previews](organ-previews/), [catalog](catalog/organ-previews.json) | Chrome renders eleven WebP navigation previews using the listed input hashes, pose and source in [render-organ-previews.mjs](../pipeline/render-organ-previews.mjs). Static specimens use the RGB volume above. Moving studies use frame zero. The eye uses the illustrative iris. Lighting, encoding and antialiasing are display choices. |

[interiors.json](catalog/interiors.json) holds one starting cut for each of the 169 photographed models. [The rule](../pipeline/build-interiors.mjs) counts labelled voxels in `catalog/textures.json` and adds no anatomical data. Models with at least four percent [flat blue samples](../research/textures.md#flat-blue-areas) also carry that share.

The viewer uses identification colors when no matched photograph is available. For the assembled eye it darkens the lens behind the iris as a display convention. For surface-only sections the browser triangulates closed intersection contours with nested holes and leaves open contours unfilled. A geometric cap is a visualization, never evidence of an interior tissue type.

## Gated human imaging

- [Left atrium](cine-heart/) uses the [Aladdin 2024 release](https://doi.org/10.5281/zenodo.13645121). The [cine catalog](catalog/cine-heart.json) pins the exact archive range, image and reference-label hashes, transform, signal lookup and the output files for HLTH01. [The pipeline](../pipeline/build-cine-heart.py) converts the 20 expert label-1 masks and their matching cine MRI crops. The full source crop is preserved in palette form. Only voxels in the label contribute grayscale samples on 3D cut faces.
- [Fifteen healthy hearts](heart-films/) use [Zenodo 10639392](https://doi.org/10.5281/zenodo.10639392) version 1.1.0. [The fetcher](../pipeline/fetch-heart-films.py) holds sizes and checksums of the four archives, [the builder](../pipeline/build-heart-films.py) crops the films and resamples the outlines, and [the catalog](catalog/heart-films.json) lists the checksum of every output. The browser builds the surfaces from the outlines. [Methods, checks and limits](../research/heart-films.md).
- [Moving chest](breath-images/) uses [TCIA 4D-Lung v2](https://doi.org/10.7937/K9/TCIA.2016.ELN8YGLE). [Input pins](../pipeline/build-breath-images.json) identify the 1,430 files. [The catalog](catalog/breath-images.json) documents the grid, phase, part names, window, crop, excluded contours and all post-conversion checksums. [The builder](../pipeline/build-breath-images.py) rasterizes the selected RT structures. The context image uses every third in-plane sample from a crop. The retained labeled intensities use the complete CT grid. Outside the context crop only the available contours are shown.
- Lighting affects the appearance of surface samples. Each 2D image uses the corresponding phase in the same study, with a teal contour overlay when showing context. The 3D surfaces are independent segmentations. Playback loops the source states without mesh interpolation. See [credits](../ATTRIBUTION.md#moving-scans).

## Motion studies

| Directory | Version and input manifest | Atlas transformation |
|---|---|---|
| [gait](gait) | [gait.json](catalog/gait.json), OpenSim 7e60ab5 | Scaled mesh instances, 114 aligned walking poses, optical markers and 232 traces. [Method](../research/gait.md) |
| [flow](flow) | [flow.json](catalog/flow.json), Zenodo 14826188 and 23161312 | Retain the complete middle inlet repeat and masked volume velocities separately. [Sampling, alignment and checks](../research/flow.md) |
| [shoulder](shoulder) | [shoulder.json](catalog/shoulder.json), Zenodo 7542486 | Keep every recorded bone pose of five trials. Turn them to the torso axes of the first sample. Merge equal STL points at 10 µm. Calculate angles, bone distances and a 20-participant comparison. [Method](../research/shoulder.md) |
| [voice](voice) | [voice.json](catalog/voice.json), OpenHSV Supplementary Movie 1, 2021 | Preserve the original video and calculate sample times and fixed-window luma. [Method](../research/voice.md) |

Each catalog records byte counts and digests. [Motion previews](catalog/motion-previews.json) are WebP renders from the cited records. The offline plugin reindexes trace metadata and values. See [credits and terms](../ATTRIBUTION.md#motion-and-flow).

## Further imaging and movement records

| Catalog with input and output digests | Source | Derivation |
|---|---|---|
| [ct-atlas](catalog/ct-atlas.json) | TotalSegmentator 2.0.1 s1111 | [109 masks, cropped context and GLBs](../research/ct-atlas.md). Geometry and grayscale from one aligned CT. |
| [running](catalog/running.json) | OpenSim 7e60ab5 | [684 fitted poses](../research/running.md), external loads, model geometry and 215 traces. Two missing talus surfaces. |
| [squat](catalog/squat.json) | OpenCap 72b5416 and OpenSim 7e60ab5 | [151 fitted poses](../research/squat.md), geometry and 179 traces. |
| [scope-heart](catalog/scope-heart.json) | PMC10573272.1 Video S1 | [132 full-color frames](../research/scope-heart.md), beginning at source frame 696. Silent, lossy H.264 excerpt plus fixed-region luma. |

[Organ previews](catalog/organ-previews.json) bind the CT image to the ordered list of geometry hashes. [Motion previews](catalog/motion-previews.json) bind each biomechanics image to the movement file and bone geometry. The two OpenSim notices match the walking notice byte for byte. [Terms and credits](../ATTRIBUTION.md#torso-running-squatting-and-cardiac-video).

## Organ pages

[organ-pages.json](catalog/organ-pages.json) lists the 67 packed files with byte counts and digests before and after compression. [fetch-organ-pages.py](../pipeline/fetch-organ-pages.py) names every source file and checks it against the CRC-32 or size its archive gives. [organ-pages.json](../pipeline/organ-pages.json) names the chosen patients and recordings. [Sources, changes and limits](../research/organ-pages.md) and [credits](../ATTRIBUTION.md#organ-pages).

| Files | Source | Derivation |
|---|---|---|
| `organ-pages/spine-*` | SPIDER, Zenodo 8009680, gradings 10159224 | T1, T2 and masks of 12 patients on one grid, 8 bit. Meshes from the masks, moved by at most 0.1 mm when packed |
| `organ-pages/ear*` | Zenodo 3355272 | CT, micro-CT and labels of F07. Surfaces of 20 ears in cochlear coordinates |
| `organ-pages/eye*` | [Left eye](https://doi.org/10.48539/HBM525.TRWD.376), its muscles, nerve and vessels in `body/female`, from the [female set](https://doi.org/10.48539/HBM637.DWBM.744) of the Human Reference Atlas | A drawn model. [unpack-eye.mjs](../pipeline/unpack-eye.mjs) takes 36 parts out of the bundled body. Surfaces moved by at most 0.013 mm when packed. Twenty closed parts filled into three label grids of 0.1, 0.04 and 0.025 mm |
| `organ-pages/muscle-*` | Zenodo 5873883 | Two blocks averaged to 0.06 µm with labels and meshes |
| `organ-pages/cell*` | jrc_hela-2, scale levels s3 and s4 | Eight surfaces and one inverted section |
| `organ-pages/ecg-rhythms.gz` | PTB-XL 1.0.3 | Ten recordings, 16 bit, unchanged |
| `organ-pages/walking-muscles.gz` | Zenodo 6655815 | Mean and quarters of three groups, 13 muscles, 200 points |
| [`catalog/bend-course.json`](catalog/bend-course.json) | Breen and colleagues 2021, supplement Table1.XLSX, SHA-256 in the file | Average share of four joints on the way down and up at every percent from 5 to 100, rounded to two decimals by [read-bend-course.py](../pipeline/read-bend-course.py) |

[reviews.json](catalog/reviews.json) holds signed reviews by experts. It is empty.

## Brain and airway

- [brain-mri.json](catalog/brain-mri.json) records checksums of the CHUV 2.1 FreeSurfer archive, selected MRI and label grids and derived files. [Methods](../research/brain-mri.md) cover orientation, masking, exact intensities and 193 surface checks. The thumbnail uses the same set of ordered surface digests.
- [airway.json](catalog/airway.json) records the SHA-256 of the PMC7407429.1 supplement, figure, stream copy and decoded output. [Methods](../research/airway.md) cover the brightness trace and full-frame search for the two closest matches. The displayed crop is a viewer setting. Only numeric data and attribution enter the plugin.

The [pupil catalogue](catalog/pupil.json) stores all 1,200 numerical samples from one [MEYELens run](https://doi.org/10.5281/zenodo.18429496), Vecchieschi et al., CC BY 4.0. The derived thumbnail shows relative area. The export omits raw timestamps, coordinates and images. See [methods](../research/pupil.md).

### Registered dissection sets

[assemblies.json](catalog/assemblies.json) references unchanged VOXEL-MAN GLBs, labels and samples from [the earlier 1 mm specimen conversion](../research/textures.md). Input digests pin both catalogs. No vertex is moved to form these views. [dissection.json](catalog/dissection.json) records per-plate SHA-256, section, origin, crop, first example coordinate and values for the 16 pairs of RGB and CT images. [dissection-previews.json](catalog/dissection-previews.json) gives the original geometry hashes, angles and rendered WebP hashes. The preview renderer uses 108% fitted zoom. [Methods and limitations](../research/dissection.md).

[Joint paths and marker differences](../research/trajectory.md) are computed from the same OpenSim and OpenCap trial exports already credited above. The original frames and signals are unchanged. The offline plugin adds three coordinates per point and the Euclidean marker-to-model distance for each walking marker.
