# Human Atlas · From the whole body to an atom

> **Working copy update, 18 December 2026.** Read the [current implementation review](atlas-implementation.md) and [design](../DESIGN.md) first. This earlier brief is a historical baseline. Ten modes, progressive loading, local slides, annotated CT, MRI, cellular volume, ECG playback and three guided paths now exist locally. Remaining work includes expert review, broader reference coverage and validated spatial links across scales.

**Implementation brief for Claude · 18 December 2026 · audited against main at `c8fc168`**  
Supersedes the assessment of `969c737`. This is a product specification and research handoff. Items under “Build” are future work. Check the current commit and rerun the baseline before changing anything.

> **Build one fast, explorable human atlas for everyone.** A curious visitor can find a structure by sight. A student can dissect it and test their recall. A teacher can share the exact view. A scientist or clinician can inspect the originating data, uncertainty and method. All four see the same evidence. Scientific integrity takes priority over visual continuity. This is an educational and research reference, with no clinical validation.

**The first demonstration should surprise people twice.** From the whole body, search for “stomach” and reach it even when the active donor lacks that organ. Then follow a second route into blood, pick the iron in a particular heme, copy the view, and step back to the original body. At every change of scale, a visitor should be able to tell what is physically connected and what came from another experiment.

[Baseline](#1-baseline) · [Experience](#2-experience) · [Visual direction](#3-visual-direction) · [Coverage](#4-coverage) · [Scientific rules](#5-scientific-rules) · [Three routes](#6-three-routes) · [Open tools](#7-open-tools) · [Speed](#8-speed) · [Delivery](#9-delivery)

## 1. Baseline

**Keep the working features. Replace the organization and presentation.** Preserve the static site, local data, original geometry, three separate references, picking, isolate/ghost/hide, marked pull-apart view, tissue highlighting, molecular representations, source links, keyboard paths, history and existing URLs. Keep the evidence boundary that ends the current tour at the nephron drawing. Extend it only with verified links.

The major remaining gap is the space **between** levels. There are three body models, a gallery of illustrations, a directory of cell resources and a molecular viewer. There are **zero routes through an embedded human microscopy specimen to a selectable atom**. Counting triangles, illustrations or links does not measure completeness.

### Reproducible local findings

I reran `node tests/check-data.mjs` successfully and inspected [the catalogs](../data/catalog/), [the loading code](../app/js/body.js) and [the current research log](further-research.md). Counts are model nodes, with repeated anatomy across references. Never add these denominators to claim unique coverage.

| Reference | Nodes with geometry / all nodes | Shapes without source label | IDs without term records¹ | Terms without definitions¹ | Triangles, full | Initial queued GLB bytes² |
|---|---:|---:|---:|---:|---:|---:|
| HRA v2.6 male | 918 / 1,129 | 208 | 273 | 31 | 6,881,494 | 19,077,524 |
| HRA v2.6 female | 956 / 1,160 | 210 | 302 | 38 | 7,756,626 | 24,423,036 |
| BodyParts3D 3.0 | 934 / 953 | 0 | 763 | 2 | 26,317,506 | 11,942,212 |

¹ Node occurrences, including group nodes. Different from “no ontology ID,” which affects 279, 286 and 27 nodes respectively.  
² Sum of catalog file sizes for default groups, excluding application assets. BodyParts3D initially shows 11 of 18 groups with 6,775,806 triangles. These are workload estimates, not measured network timings.

| Area | Already improved | Still missing |
|---|---|---|
| Body | [v2.6 rebuild](hra-release-comparison.md), separate BodyParts3D skeleton, teeth, stomach, limbs and muscles | Search across references, reviewed completeness matrix, variants, calibrated comparisons and independent anatomical review. The HRA donors still omit many bones, muscles and the stomach. |
| Tissue | 27 illustrations across 12 organ categories, up from 22. All 248 mapping rows find shapes. | 42 rely on case folding, 24 lack ontology IDs. No embedded measured tissue volume. The old “22” in research point 1 is stale. |
| Cell | Four external libraries and a tissue-linked glossary | No embedded microscopy, cell boundary, organelle mask, raw/segmented comparison or validated cell-to-protein route. |
| Molecule | Six live entries. Synthetic 1BNA separated. Unknown DNA origin in 2CV5 disclosed. Offline fetch script exists. | Zero bundled coordinate files. “Atoms” changes rendering to spheres. It lacks atom identity, selection history, measurements and a reproducible atom link. |
| Navigation | Tissue groups and body cameras can be restored. The tour no longer fabricates a kidney-to-DNA path. | Current search depends on the loaded body catalog, truncates to 40 results, and Enter takes the first. Hidden parts, system states, pull-apart amount and molecule style are absent from shared links. |
| Evidence | Source labels and cross-reference warnings improved | Missing direct citations for transitions, uncertainty overlays, label review, per-record rights decisions and a license for original project code. |

**Prior browser evidence.** Isolated Chrome checks exercised both HRA bodies, BodyParts3D lazy loading, 27 legends, selection, history, the guided stopping point and six live PDB entries. Albumin needed a retry. A 390 × 844 emulation showed the search result title clipped on the left. The [CSS](../app/css/base.css) right-aligns a wide results menu to a narrow input, hides Sources below 900 px and stacks two panels under the stage. These are observed layout problems and code findings. Physical phone performance, visual correctness of every structure and expert review remain open.

## 2. Experience

### One workspace, three independent choices

1. **Where am I?** A persistent path carries location and laterality. Browse by region, system, structure, process or a guided question. The same entity can appear in several trees without duplicating its geometry.
2. **How close am I?** A scale control moves among body, region, organ, tissue, cell, organelle, macromolecule, residue or ligand, and atom. Steps appear only where supported. A drawing has no invented magnification.
3. **What am I doing?** Changing mode preserves subject, reference and history. A separate detail preference offers **Plain language · Anatomical terms · Research detail**. It changes vocabulary, labels and depth of evidence. Users can switch freely without choosing a profession or creating an account.

| Mode | Primary interaction | Guardrail |
|---|---|---|
| Explore | Tap, orbit, peel one layer, reveal neighbors, follow a highlighted path. | A compact locator keeps the selected region visible on the whole reference. |
| Dissect | Hide, ghost, pin, isolate, undo, cut with a movable plane, restore context. | Name cut surfaces and exploded views. A cut through a solid mesh reveals geometry only. Never fabricate a lumen. |
| Scan | Scroll calibrated slices, link orthogonal crosshairs, compare raw signal and segmentation, adjust window or channel. | Show axes, side, pixel/voxel spacing, acquisition and specimen. Disable unsupported measurements. |
| Compare | Pin two references, two sections, or measured data beside a model. | Default to independent panes. Link rotation only with compatible axes. Spatial overlay requires validated registration. |
| Inspect | Select a cell, organelle, chain, residue, ligand or atom. Trace identifiers, assay and uncertainty. | Evidence stays accessible in every other mode too. |
| Learn | Guided routes, hide-and-recall labels, identify a structure, explain the evidence, save a teaching view. | Questions and accepted synonyms come from reviewed entries. Never mark an ambiguous pick wrong. |
| Motion | Replay a sourced time series or explicitly modeled movement. Scrub, slow, pause and compare frames. | Show the time base, inputs, model and limitations. Keep unavailable until a trace or validated simulation exists. |

### How zoom should feel

- Scroll or pinch toward the pointer. Tap to focus. Orbit the selected structure, retain orientation, let Escape step out. Provide a single-pointer alternative to every gesture. Zoom back restores the previous framing, labels, opacity and plane.
- Within one registered dataset, stream finer detail under a stable point. Show a scale bar at the selected depth for perspective 3D. Show a depth reference or switch to orthographic for measurement.
- When evidence changes, hold the current view and reveal the next **actual** preview alongside it. Offer a short choice such as “Open kidney scan · different donor” or “View principal cell · illustration.” Keep the parent in a small return view. Crossfade only after confirmation. Never morph a drawing into a scan.
- For a missing link show the last supported level, why the next one is unavailable and what else exists. Direct search can still open an independent example. No dead-end spinner, fake detail, automatic detour or empty “coming soon” mode.
- Keep positions in **local coordinate frames** with explicit units and transforms. Switch renderers and recenter at scale boundaries. Do not place metre-scale bodies and ångström-scale coordinates in one floating-point scene. A path records evidence and navigation separately.

### Search that understands the entire atlas

Generate a compact index from **all** catalogs before loading any geometry. Index common and anatomical names, source aliases, laterality, region, system, ontology IDs, protein accessions, PDB IDs and supported atom selectors. Treat fuzzy matches as suggestions. An alias never establishes scientific equivalence.

**Acceptance example.** While viewing the HRA female model, type “stomach.” Offer “Stomach · BodyParts3D · separate reference” and explain the current donor has no matching mesh. Choosing it opens `#/body/bp3d/FMA7148`. Back returns to the previous female view. From a direct tissue link, the same search works before a body is loaded. Arrow keys move focus, Enter confirms the highlighted result, Escape restores focus. Group by type and expose results beyond the first page.

## 3. Visual direction

### A contemporary scientific plate that can move

Study the [reference atlas](https://the-human-atlas.openai.chatgpt.site/#body) for its organization. Its public markup and startup script expose a central scene, global search, Explore, Inspect, a location trail, scene tools, scale, time controls, saved moments and a still-image fallback. I inspected those public files, without a live interaction review. Take the clarity of those controls forward. Give this atlas its own composition and evidence model.

**Opening frame.** Show the body immediately, upright and large, with breathing room above the skull and below the feet. Use a real, cached rendering of the selected reference while 3D loads. Choose the broad BodyParts3D overview initially if its rights and geometry pass review. Otherwise open the verified HRA reference with a visible coverage note. Restore a returning visitor's chosen reference. Offer “Find a structure,” “Peel back a layer” and “Follow a journey” directly on the stage. No marketing page or introductory modal.

**Signature moment.** On selecting a kidney, the rest of the body recedes to a low-contrast silhouette. A fine leader points to the selected feature. The body locator stays put. The next available views appear as a narrow strip of genuine, credited previews labeled “Diagram,” “Scan” and “Related evidence.” As the visitor enters a scan, the locator changes to a sectional overview. This gives continuity without suggesting that unrelated images were captured at the selected point.

~~~text
Desktop · example state after selecting a kidney
┌───────────────────────────────────────────────────────────────────────┐
│ Human Atlas     Search all references  /       Explore   Inspect   ⋯  │
│ Body  ›  Urinary system  ›  Kidney                  HRA · donor view  │
│                                                                       │
│ Regions             [large, unobscured specimen]             Anterior  │
│ Systems                                                 orientation  │
│ Layers                      ───────── Kidney                         │
│                                                        body locator  │
│                                                                       │
│   Undo   Isolate   Ghost   Section   Reset                    ├─┤ cm  │
│   Related views     Diagram · nephron     Scan · different donor      │
│   Source · release · evidence type                    View evidence  │
└───────────────────────────────────────────────────────────────────────┘
~~~

**Visual system**

- Use deep ink `#101820` for the 3D field, slightly lighter `#1B2832` for tools, bone white `#F4F1E8` for primary type, muted `#B7C6CE` for metadata and amber `#FFD28B` for focus. Offer a warm paper reading surface for lessons and printing. These are interface colors only. Verify contrast on actual backgrounds.
- Use a restrained editorial serif for selected structure titles, a humanist sans for controls and tabular numerals for scales. Candidate open families are [Source Serif](https://github.com/adobe-fonts/source-serif) and [Source Sans](https://github.com/adobe-fonts/source-sans). Vendor only necessary licensed subsets, with system fallbacks. Start at 16 px body, 14 px controls, 24–32 px titles. Make text zoomable.
- Keep source colors available. Offer a separately labeled teaching palette with colorblind-safe patterns and a legend. Preserve scan intensities and original microscopy channels. Silhouette outlines and numbered leader lines identify selection without painting over the evidence. No imagined tissue textures, decorative vessels or fabricated photorealism.
- Use broad soft lighting and restrained contact shading for meshes. Keep a neutral inspection preset. Shadows must not suggest false gaps. Limit automatic labels to a few visible landmarks, avoid crossed leaders, hide occluded labels unless the user asks for depth cues, and keep pinned labels stable while orbiting.
- Keep one active tool conspicuous. Show names on unfamiliar controls. Replace rows of tiny state buttons with a searchable tree, visible layer state and one contextual control strip. The inspector starts with the name, one sourced sentence, reference and evidence status. Expand into relations, method, IDs, uncertainty, citation and rights.
- Animate focus with short, interruptible camera moves. No idle spinning by default. Respect reduced motion in JS, WebGL and CSS. Playback and data loading each have their own stop action.

**Responsive behavior**

| Width or condition | Layout and test |
|---|---|
| Wide desktop | Stage dominates. Allow one pinned 320–380 px inspector and a compact tool rail. Reframe in the remaining viewport. Keep both comparison panes usable. |
| Tablet or short landscape | Collapse the tree into an overlay. Move frequent tools to the near edge. Offer sequential comparison with a fixed camera when two panes are cramped. |
| Phone portrait | Full-width search dialog anchored to viewport safe areas. Keep results above the virtual keyboard. Use one bottom sheet with collapsed, half and full positions. Preserve a large interactive stage when collapsed. Source, reset and Back stay reachable. |
| Low power, failed graphics or offline | Offer sourced stills, textual hierarchy, labels, evidence and available downloaded packs. Explicitly mark unavailable interactions. Never show a static image as live 3D. |

Test 320, 360, 390, 430, 768, 1024 and 1440 CSS pixels, both orientations, large text, keyboard open, long terminology, screen reader and reduced motion. Target [WCAG 2.2 AA](https://www.w3.org/TR/WCAG22/), 44 px comfortable touch targets, focus visibility, keyboard traversal, non-drag controls, visible measurement units and a synchronized accessible outline outside the canvas. Localize strings separately from stable IDs. Never generate unsourced medical translations.

## 4. Coverage

**Build a whole-anatomy inventory in parallel with the first deep routes.** Three compelling journeys alone would still leave an incomplete atlas. Use versioned [HRA reference objects](https://humanatlas.io/3d-reference-library), [ASCT+B relationships](https://github.com/hubmapconsortium/ccf-asct-reporter), [UBERON](https://obofoundry.org/ontology/uberon.html), [Cell Ontology](https://obofoundry.org/ontology/cl.html) and an anatomist-reviewed teaching outline. Audit every proposed term against a human source. Freeze the checklist version before calculating percentages.

The following is a **scope checklist to audit**, not a claim that each item is missing or that any particular dataset supplies it.

| Domain | Required inventory and useful interactions |
|---|---|
| Surface and regional anatomy | Skin and appendages, fascia, fat, landmarks, cavities, spaces and membranes. Browse head, neck, thorax, abdomen, pelvis, perineum, back and both limbs down to digits. |
| Skeleton and connective tissues | Individual bones, landmarks, teeth, cartilage, joints, discs, ligaments and tendons. Inspect articular surfaces and paired structures. |
| Muscles and movement | Superficial and deep layers, named heads and compartments, attachment sites, innervation and actions where sourced. Separate measured movement from simulation. |
| Neural and sensory | Brain subdivisions, spinal cord, roots, cranial and peripheral nerves, autonomic pathways, eye, ear, olfactory and taste structures. Separate tracts from inferred pathways. |
| Cardiovascular, blood and lymph | Chambers, valves, coronary and major systemic branches, veins, microcirculation, blood cells, lymphatic drainage, nodes, spleen, marrow and thymus. Trace branches only with documented connectivity. |
| Respiratory and digestive | Upper and lower airway, pleura, lung units, oral cavity, salivary structures, gut segments and walls, liver, biliary tract, pancreas and peritoneal relations. |
| Urinary, endocrine and reproductive | Kidney regions and nephron segments, urinary tract, endocrine glands, reproductive anatomy across references, breast, pelvic floor and relevant developmental context. Handle placenta and life stages as distinct contexts. |
| Histology and cells | Epithelial, connective, muscle and neural tissue, blood, extracellular matrix, named cell types, membranes, nuclei and organelles. Pair drawings with measured sections where possible. |
| Molecular and atomic | Proteins, nucleic acids, complexes, lipids, glycans, metabolites, ligands, ions and cofactors as records permit. Support residue, nucleotide, component and atom selection. Preserve missing coordinates. |
| Variation | Multiple donors, age bands, laterality, normal variants, sampling context and pathology as separately sourced collections. Expose what is unknown. No synthetic “average” person. |

**Coverage ledger.** For each required concept × side × relevant reference, record stable ID, aliases, hierarchy, geometry, resolution, source, relationships, review and absence reason. Distinguish **verified, present but unreviewed, approximate, external only, missing, inapplicable and disputed**. Report reviewed concept coverage, geometry availability, definitions, cell links and atom routes separately by system. Publish the denominators, exclusions and changes. Never count a group node as a mesh or a mirrored limb as a second observation.

### Close the remaining data defects

- **Labels.** Of 418 unlabeled HRA shapes, 360 have a source organ field containing `Brain` (180 per donor). Prioritize the upstream Allen mapping. Require a matching model version and documented identifier correspondence. Inspect the other 58 individually. Do not infer anatomy by proximity or prettified filenames.
- **Terms and hierarchy.** Preserve the FMA–Uberon distinction. A unique cross-reference is a lead. Verify original text reuse rights and equivalence before showing it as a definition. Resolve or flag `UBERON:0010140`, the 30 missing organ file references, six absent female structures, two name-only rows and female gingiva reference to a male file. Keep all parents on the 70 multi-system BodyParts3D entries.
- **Tissue.** Review the 42 case-only matches for collisions, 24 unmapped IDs and 58 stale pancreas rows. Keep original IDs and screenshots of verified highlights. The two intercalated-cell groups in the cortical duct diagram share `CL:1000715`. A broad ontology ID cannot uniquely restore either shape. Save the drawing and group too.
- **BodyParts3D.** Compare the mirrored STL conversion with the [original 3.0 OBJ archive description](https://dbarchive.biosciencedbc.jp/data/bodyparts3d/20110915/README_e.html). Check units, axes, side, bounds, part IDs, surface distances, normals, 34 degenerate triangles, overlaps and gaps. Keep the existing attribution and separation under [rule 5](../RULES.md). The [archive license page](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html) and the mirror carry different statements. Establish the rights of the exact files before redistribution changes. The [2013 archive](https://dbarchive.biosciencedbc.jp/data/bodyparts3d/20130619/) is a separate comparison candidate.
- **Variation and comparison.** Evaluate [TotalSegmentator's published CT dataset](https://zenodo.org/records/8367088) for a separate scan cohort. Check per-case suitability, acquisition, field of view, permissions, de-identification and mask quality. Review [task-specific model terms](https://github.com/wasserth/TotalSegmentator) independently. A segmentation cannot certify normal anatomy.

## 5. Scientific rules

### State exactly what the visitor is seeing

| Evidence | Required visible context |
|---|---|
| Acquisition | Modality, specimen, preparation, axes, spacing, region and limitations. Distinguish pixel spacing from resolving power. |
| Surface or mask | Parent acquisition or reference, manual versus algorithmic segmentation, corrections, uncertainties, processing and review. |
| Illustration | Author, anatomical concept and source. Mark schematic. Disable metric rulers. |
| Experimental molecular model | Accession, revision, method, assembly, resolution where applicable, sequence source, expression host, ligands, missing residues and validation. Coordinates are models fitted to data. |
| Prediction, simulation or interpolation | Separate opt-in view with inputs, version, assumptions, confidence or error, and validation domain. Never fill missing reference anatomy with generative content. |
| Biological association | The exact supporting observation, tissue, cell type, assay, cohort and citation. Distinguish RNA expression, protein detection, localization, functional evidence and mere co-occurrence. |

Create a small versioned catalog of **entities, assets and relationships**. A relationship is itself a scientific claim. Store the relevant figure, table, record or row rather than only a project homepage. A shared name, neighboring coordinates, or a database cross-reference alone cannot prove identity.

~~~text
Entity        stable ID, terminology version, display name, synonyms, side, taxon
Asset         entity ID, source accession and revision, specimen or unknown,
              method, evidence class, native frame and units, spacing, checksum,
              transformations, derivative history, license and credit
Relationship  from, predicate, to, evidence locator, scope, specimen relation,
              registration ID if spatial, uncertainty, review status and date
View          asset versions, camera or slice, selected IDs, mode, layers,
              clip planes, representation, measurement selections and history
~~~

**Enforce the boundary in code.** Same acquisition or registered subvolume permits spatial movement only with a verified transformation and error bound appropriate to that feature. Same donor alone is insufficient. Different donors, class-level examples and experimental structures open as related evidence. Unknown specimen identity stays unknown. A missing, disputed or unreviewed edge cannot silently advance a guided tour.

**Review and reuse.** Follow [RULES.md](../RULES.md), [sources.json](sources.json), [provenance](../data/PROVENANCE.md) and [credits](../ATTRIBUTION.md). Check licenses separately for software, meshes, images, masks, annotations, text, fonts and weights. Open access does not establish redistribution rights. Keep unclear material outside the bundle. Use traceable plain-language summaries reviewed against sources. Provide a reproducible issue link for every selection. Obtain domain review for anatomy, microscopy and molecular claims. Record reviewer, version and date. Never invent sign-off.

## 6. Three routes

### A. Blood to iron · first atom milestone

**Question:** Where is the iron in hemoglobin?

1. Open the circulation overview. Link to a blood lesson using [erythrocytes and hemoglobin](https://openstax.org/books/anatomy-and-physiology-2e/pages/18-3-erythrocytes). A vessel mesh does not contain a measured red cell. Show a reviewed independent erythrocyte image only after acquiring the appropriate rights. Until then, keep this a sourced text link.
2. Open [human deoxyhemoglobin 4HHB](https://www.rcsb.org/structure/4HHB). Begin with the entire assembly fitted to screen. Highlight the heme groups, then isolate one and select its iron. Keep a small return view of the protein.
3. **Exact regression fixture.** In the [deposited PDB file](https://files.rcsb.org/download/4HHB.pdb), author chain A, HEM 142, atom FE has coordinates **(18.362, 18.488, 23.755) Å**. I checked the coordinate record. Resolve by identity, not global serial number. Verify exactly one result in the deposited frame, element Fe, correct units and stable restoration after changing representation.
4. Offer a two-atom distance tool. Compute in native coordinates, record assembly copies and show sensible precision. A distance alone does not establish a bond. Space-filling radii and bond rules are visual conventions. Do not depict electron orbits or add imaginary atoms.

### B. Kidney to a water channel · first deep tissue milestone

**Question:** How does a named cell in a kidney diagram relate to a molecular structure?

- **Already in this repo.** `VH_M_kidney` or `VH_F_kidney` → `UBERON:0002113` → `2d-ftu-kidney-nephron` → `Cortical_Collecting_Duct` → `2d-ftu-kidney-cortical-collecting-duct` → `Cortical_Collecting_Duct_Principal_Cell` → `CL:1000714`. These keys are present. Verify the concept relationships before publishing new transitions.
- **Measured volume branch.** Evaluate [ESRF kidney S-20-28](https://human-organ-atlas.esrf.fr/explore/organ/kidney/S-20-28) and [VOI-04 at 2.5 µm](https://doi.org/10.15151/esrf-dc-2191835557). Show the whole organ, a documented crop and linked orthogonal slices. Prove the transform before drawing the zoom box. The scan comes from a separate donor. Do not identify a particular principal cell from scale alone.
- **Cell evidence branch.** Review [human kidney cell states and niches](https://www.nature.com/articles/s41586-023-05769-3), the [HuBMAP portal](https://hubmapconsortium.org/hubmap-data/) and [human kidney immunostaining](https://pmc.ncbi.nlm.nih.gov/articles/PMC5612122/). Record the exact human specimen, assay, annotation and reuse permission. [Human Protein Atlas kidney evidence](https://www.proteinatlas.org/humanproteome/tissue/kidney) supports pursuing AQP2 in collecting ducts. Verify subtype and regional specificity separately. If evidence supports only the broader cell class, display that narrower claim about what was measured.
- **Related structure.** [4NEF](https://www.rcsb.org/structure/4NEF) maps to human AQP2, UniProt P41181. It is a proposed addition outside the current six. In the [PDB coordinates](https://files.rcsb.org/download/4NEF.pdb), chain A, ASN 68, atom CA is **(41.121, 109.017, 21.990) Å**. Here CA is the alpha carbon, element C. This makes a useful test against accidental calcium labeling. This selection carries no additional functional claim.
- **What is still open.** No particular cell in that scan was linked to that structure. Keep these branches explicit. A complete measured cell step requires a traceable cell image or volume with reviewed identity.

### C. Pancreas to insulin · first organelle milestone

**Question:** What can we see inside a cell, and what do we know about its contents?

Open `2d-ftu-pancreas-endocrine-pancreas` → `Pancreatic_B_Cell`. Compare the [human pancreas protein atlas](https://www.proteinatlas.org/humanproteome/tissue/pancreas) with [published human pancreas nanotomy](https://www.nature.com/articles/s41467-020-16287-5). Select a reviewed donor section with known cohort, label the actual islet, cell and secretory granule, and preserve the original field of view as an inset. Confirm image rights separately from article rights. A 2D EM section stays 2D. Granule appearance alone cannot identify all molecular contents.

Open [3I40](https://www.rcsb.org/structure/3I40) as a related experimental example. Show that this human insulin was expressed in E. coli. Do not imply it was extracted from the selected granule. Allow chain, residue and atom selection.

**Independent 3D cell track.** Prototype raw EM and individually switchable organelle masks from a verified human [CellMap](https://cellmapchallenge.janelia.org/page/about) dataset. [Janelia's storage documentation](https://janelia-cellmap.github.io/cellmap-schemas/cellmap-conventions/s3-overview/) identifies `jrc_hela-2` as a HeLa example. Check the exact crop, labels, annotation method, license and use conditions. A cultured cell line belongs in its own exhibit, never as a substitute for a kidney or pancreas cell.

## 7. Open tools

**Use the smallest tool that solves the measured problem.** Keep one shell and a common selection model. Load specialist viewers only when opened. Require an open-source license, a pinned version, notices, a maintenance check and a static deployment test before adoption. These are candidates for focused trials, not a list of dependencies to install together.

| Need | Starting point | What to test |
|---|---|---|
| Whole anatomy | Existing Three.js and Draco pipeline. Study [Open Anatomy Project](https://www.openanatomy.org/technology.html), [Open Anatomy Atlas](https://github.com/CognitionLabSNUC/open-anatomy-atlas) and [Z-Anatomy](https://github.com/Z-Anatomy/Unity-app_Z-Anatomy). | Compare atlas interoperability, dissection, sectioning and recall tools. Establish asset provenance separately. Two derivatives of BodyParts3D do not constitute independent anatomical validation. |
| Mesh delivery | [meshoptimizer](https://github.com/zeux/meshoptimizer) with the current glTF pipeline | Compare bytes, decoding, visual error and pick accuracy against Draco. Keep original geometry and one derivative per useful detail level. |
| Large histology and EM | [OpenSeadragon](https://openseadragon.github.io/examples/creating-zooming-images/) for tiled 2D. [OME-Zarr](https://ngff.openmicroscopy.org/0.5/index.html) for calibrated multiscale volumes. | Verify tile seams, orientation, channel values, scale, provenance and cold loading on mobile. |
| Volume and segmentation | [Neuroglancer](https://github.com/google/neuroglancer) for large multiscale data, or [vtk.js](https://github.com/Kitware/vtk-js) for a custom integrated section viewer | Trial one kidney crop in both. Choose one by memory, fidelity, accessibility and transfer size. Validate slices against source pixels. |
| Spatial biology | [Vitessce](https://github.com/vitessce/vitessce) and [HRA ASCT+B Reporter](https://github.com/hubmapconsortium/ccf-asct-reporter) | Link cell selections to spatial observations, biomarker tables and assay metadata. Keep abstract relationship graphs distinct from physical coordinates. |
| Atom inspection | [3Dmol.js selection API](https://3dmol.org/doc/GLModel.ts.html) already available. Compare [Mol*](https://github.com/molstar/molstar) for complex assemblies, maps and validation. | Deliver 4HHB in the existing viewer first. Add PDBx/mmCIF for larger entries. Preserve author and label IDs, model, assembly operator, insertion code, alternate location and occupancy. |
| Editor ergonomics and motion | [Avetis's post](https://x.com/azakhary/status/2133222828396724334), [Humanoit](https://github.com/azakhary/humanoit), [OpenSim walking example](https://github.com/opensim-org/opensim-core/blob/main/OpenSim/Examples/Moco/example3DWalking/README.txt) | Study direct manipulation, local detail and undo. Humanoit's [license inventory](https://github.com/azakhary/humanoit/blob/main/LICENSES.md) excludes most art and data from its general grant. Sculpting and muscle deformation are visual techniques. For motion, use separately validated human biomechanics and check the specific model rights. |

**Molecular content policy.** Audit each polymer, ligand, organism, expression host and construct. Keep 1BNA out of the human path and 2CV5 DNA origin unknown unless evidence changes. Confirm [RCSB reuse terms](https://www.rcsb.org/pages/policies) for each content type. Use [the existing fetcher](../pipeline/fetch-molecules.mjs) for approved PDB entries. Extend its header check with parsed identity, coordinate counts, source revision and assembly tests. Do not bundle the synthetic example as human. Record the explicit example exception or omit it from the strict pack.

## 8. Speed

At 10 Mbit/s, 19,077,524 bytes alone take about **15.3 seconds** and 24,423,036 take **19.5 seconds** if transmitted at catalog size. This excludes latency, other assets, decoding and GPU upload. The visitor must be able to explore before the full model arrives.

### Proposed budgets, to validate on hardware

| Metric | Target | How to test |
|---|---|---|
| First useful image | ≤1.5 s on the reference connection | Actual selected body or section with working controls, no blank canvas or unrelated poster. |
| First interactive anatomy | ≤4 s in 9/10 cold runs, ≤2.5 MB transferred to this point | 10 Mbit/s down, 80 ms RTT, named midrange Android phone. A real pick must return the correct source ID. Log first full-detail completion separately. |
| Web responsiveness | LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1 | [Web Vitals](https://web.dev/articles/vitals) at p75 by mobile and desktop population. Separate field results from lab proxies. |
| Navigation | Cached search p95 ≤100 ms, visible selection feedback p95 ≤150 ms | Measure typing through painted results. Include hidden-group requests, cancellation and slow networks. |
| Motion | Target 60 fps desktop, 30 fps midrange mobile during orbit | Record p95 frame time, longest stall, device, temperature and dropped frames for a repeatable 30-second path. |
| Stability | No crash or lost selection in 20 mode/reference cycles | Record CPU heap, GPU resource counts, peak decoded bytes, context loss and recovery. After warm-up, repeated cycles must reach a plateau. |
| Scientific fidelity | Every benchmark target resolves to the same ID at each supported level of detail | Compare landmarks, sidedness, thin structures, silhouette and surface deviation against originals. Block inaccurate derivatives regardless of speed. |

### Changes in implementation order

1. **Measure before rewriting.** Add marks for preview, index ready, first pick, selected part ready, full detail, first slice and atom ready. Record network, long tasks, draw calls, triangles, texture memory and decode time. Test the current and candidate builds on the same devices.
2. **Prioritize the requested view.** [main.js](../app/js/main.js) currently waits for five catalogs. Split a tiny reference manifest and cross-reference search index from heavy definitions. A molecular deep link should never download whole bodies. A direct stomach link should fetch its relevant group before unrelated systems.
3. **Make the first model cheap.** [body.js](../app/js/body.js) already has parallel loading, dirty rendering and lazy groups for BodyParts3D. Replace smallest-file-first loading with selected structure, visible neighbors, coarse overview and optional detail. Generate ID-preserving levels of detail offline. Keep thin nerves and small vessels individually addressable. Never silently omit a structure just to meet budget.
4. **Bound GPU and CPU work.** Decode in workers, stagger uploads and limit concurrency on low-memory devices. Reduce pixel ratio while moving and restore it when idle. Profile GPU readback before changing picking. Stop idle scheduling and inactive spins. Cancel stale fetches and dispose stale decoded geometry, materials, textures, masks and viewers. Recover from WebGL context loss.
5. **Tile large images.** Use thumbnails in galleries. Load a single full SVG for the active diagram and preserve semantic group IDs. Stream only visible image tiles or volume chunks plus a small margin. Bound the cache by decoded bytes, evict least-recently-used data and keep raw detail retrievable.
6. **Make failure recoverable.** Serve compressed metadata and versioned assets with appropriate caching. Offer explicit downloadable packs with byte counts, version, checksum, credits and removal. Verify offline from a fresh session after installation. On network loss, retain the last valid view, explain missing assets and offer retry or lower detail. Test a missing chunk, wrong PDB entry, stale manifest, quota exhaustion and a rapid switch during loading.

## 9. Delivery

### First pull request

- [ ] Reproduce this baseline, archive screenshots and traces, correct stale research counts and add automated regression cases before changing layout.
- [ ] Fix mobile search clipping and Sources access. Add global search across unloaded references with the female-to-stomach round trip, keyboard selection and an accessible result list.
- [ ] Implement the specimen-first layout for body and molecule, a persistent trail, a viewport-safe inspector and a source-preserving fallback. Keep all existing deep links working.
- [ ] Make 4HHB selectable through HEM A 142 → FE, add share and restore, and prove it works from a local coordinate file. Deliver this before proposing a viewer replacement.
- [ ] Compare performance to baseline and list any failing targets. Preserve the no-build static app rule and keep generated data changes separate from application commits.

### Follow-through releases

| Milestone | Deliverable | Evidence needed to close |
|---|---|---|
| 1 · Whole anatomy | Coverage ledger across all systems, region navigation, reviewed reference switching, sectioning and progressive rendering | Publish omissions by donor and side. Demonstrate a small structure, a deep organ and a hidden muscle on a physical phone. |
| 2 · Measured tissue | Kidney volume, orthogonal sections and reviewed diagram transitions | Verify source pixels, voxel metadata, transformations and cross-specimen warnings. |
| 3 · Cells and organelles | Pancreatic EM, separate 3D human cell specimen, raw/segmentation toggle and linked inspection | Review the selected cell and masks. Open real evidence from each annotation. |
| 4 · Cross-scale atlas | Three reversible biological journeys plus independent exploration of every covered region | Publish a relationship ledger. Count complete journeys separately from partial lessons. Mark unavailable steps honestly. |
| 5 · Comparison and motion | Donor comparisons, optional validated movement, downloadable lessons and reusable views | Show model assumptions, spatial error, time base, measured versus simulated status and independent review. |

**Definition of a complete route.** A user can start on the body, open a sourced tissue observation, inspect an identified human cell, follow an evidenced molecular relationship, select an atom and return without losing context. If a route claims an organelle step, that step needs its own observation. Report which links are spatial, which are from another specimen and which are biological associations. A continuous registered body-to-atom acquisition is not assumed.

### Release checks and handoff

- Run `node tests/check-data.mjs` and [the browser suite](../tests/README.md). Extend [check-app.mjs](../tests/check-app.mjs) beyond a canvas-exists check. Assert actual selected atom identities, visible labels, review status and working source links. A skipped network test stays unverified.
- Test Chrome, Safari and Firefox, physical iOS and Android, narrow landscape, high DPI, touch, keyboard-only, screen reader, slow network, reduced motion and offline. Include screenshots for every major mode and a phone recording of the entire return journey.
- Reject unknown transforms, wrong species, broken source URLs, missing checksums, duplicate stable keys, ambiguous aliases and mixed-up donor state. Add negative fixtures for a schematic ruler, left/right reversal, unrelated specimen and a guessed cell-to-protein link.
- Invite at least five participants per audience group to find a missing donor structure, identify a rendering type, return to a saved atom and explain when the specimen changed. Proposed pass criterion is at least four of five per group completing each task unaided. Treat this as formative usability evidence. Scientific review is separate.
- Settle an open-source license for original code with the owner and preserve third-party notices. Make each release reproducible from pinned inputs. Report corrected upstream discrepancies publicly only with authorization.
- Return a working build, a short before/after walkthrough, changed files, exact tests and outcomes, remaining gaps with reasons, measured performance and a source/rights manifest. State plainly when evidence, hardware or review was unavailable.

**What “100× better” means here.** Demonstrate broader verified coverage, less time to a first useful interaction, deeper inspectable evidence and fewer wrong inferences. Publish each result independently. No composite score, claim of anatomical completeness or scientific endorsement without a defensible basis.
