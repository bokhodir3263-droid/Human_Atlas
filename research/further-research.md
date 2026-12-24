# Where more research is needed

See the [current implementation review](atlas-implementation.md) for evidence and status across all ten modes. The numbered points below preserve the earlier investigations.

## 1. Tissue in 3D (the biggest gap)

- **Now:** the tissue level shows the 27 HuBMAP 2D illustrations of functional tissue units, marked "schematic". They are expert-reviewed drawings, not 3D and not scans.
- **Filled for one organ 2026-12-18:** the scan level shows three pieces of a measured HiP-CT scan of one donor's kidney from the Human Organ Atlas (donor S-20-28; doi:10.15151/ESRF-DC-2008212555 and doi:10.15151/ESRF-DC-2191835557; CC BY 4.0): the whole organ at 400 µm voxels and two 256-voxel cubes of zoom VOI-04 at 10 µm and 2.5 µm. They are slice views, not surfaces. The full volumes stay at the source.
- **Missing:** the same for other organs; the full-resolution volumes; any labelled structure inside a scan. The atlas names no structure in the scan pieces because the data read here carries no labels.
- **To do:** choose the next organs (the audit asks for two more after the kidney), record each dataset DOI, donor and license, and cut pieces with `pipeline/build-scan.mjs`. Decide whether the atlas should link to the source's own web viewer for the full volumes.

## 2. Cells and organelles as real 3D models

- A measured region of HeLa jrc_hela-2 is now local, with mitochondrial and ER label volumes, slice inspection and 3D voxel boundaries. See [preparation and hashes](../data/PROVENANCE.md). The independent islet figure preserves the published panel labels and scales.
- Still needed are whole cells, additional organelles, a matching human kidney cell and independent verification of the annotations. The HeLa culture cannot fill the kidney gap.

## 3. Molecules offline

- **Now:** ten RCSB coordinate records are bundled locally: four kidney marker proteins (4NEF, 4CSK, 6TQK, 2O72), five other human entries (2CV5, 4HHB, 3I40, 1HZH, 1AO6) and 1BNA as a shape example. Without internet that level is empty. See the molecular file manifest for exact downloads.
- **Verified locally.** `node pipeline/fetch-molecules.mjs` retrieved ten original coordinate files. The manifest records the URL, date, bytes and SHA-256.
- **Checked per chain (2026-12-18, RCSB entry pages):** every protein chain in the nine human entries is listed as Homo sapiens. The 146-base-pair DNA in 2CV5 has no organism given, so the atlas does not call that DNA human. Expression systems (many "human" proteins are made in bacteria, yeast or cultured cells) were not read and are not shown.
- **Also:** 1BNA is a synthetic DNA fragment, not taken from a human. It is listed apart as a shape example. No experimentally measured structure of human genomic DNA has been chosen. A wider, reviewed list of human molecules (ribosome, ATP synthase, collagen, ion channels) needs choosing entry by entry.
- **Linked for the kidney only:** see open point 13.

## 4. Which HRA release

- **Done 2026-12-18:** the atlas data was rebuilt from **HRA v2.6, dated 2026-12-15** (release list in `hubmapconsortium/hra-kg`; bodies v1.10, 3D part table v1.11, 2D table v1.7). `pipeline/fetch-hra.mjs` downloads the release and checks every file against the size and SHA-256 in the release's own manifest. What changed against v2.0: `research/hra-release-comparison.md`.
- The research report's "HRA v2.0 (Mar 2025)" does not match the release dates read from the release lists (v2.0 is dated 2023-12-15).
- v2.6 has a first 3D tissue unit, a kidney glomerulus. It is not in the atlas (open point 16).
- **To do:** when a newer release appears, run `pipeline/` again and compare the counts that `tests/check-data.mjs` prints.

## 5. Names and definitions that are missing or imperfect

- `node tests/check-data.mjs` counts each gap by itself. Male donor: 1,129 parts, 277 with no label, 279 with no ontology id, 273 with an id but no term text bundled (272 of them FMA), 31 with a term but no definition text, 77 with no organ page. Female donor: 1,160 parts, 281, 286, 302 (all FMA), 38, 105.
- **Labels: not filled, no source found.** Parts with no label are mostly brain sub-structures (about 180 per donor; the brain is the Allen brain model) and grouping nodes. The whole-body part table of v2.6 does not label them, and neither does any of the 84 per-organ tables of the release (checked 2026-12-18). The atlas shows them with the model's own node name and says so. **To do:** ask HuBMAP, or match the brain meshes to the Allen atlas structure list if their node names turn out to be Allen ids. Nothing was matched by hand.
- **Definitions: partly filled.** FMA text is not bundled. Uberon publishes its own cross-references to FMA; where exactly one live Uberon term cross-references an FMA id, the atlas shows that term's name and definition and says that it is a cross-reference, not a statement that the two are the same. That gives a definition to 17 parts of the male donor, 19 of the female donor and 161 parts of the BodyParts3D body. Of 1,214 FMA ids in the atlas, 182 are cross-referenced by exactly one Uberon term and 1,032 by none. **To do:** check the FMA license and bundle its own definitions.
- Uberon definitions are written for many species, not only humans. The atlas says so beside each definition. **To do:** a human-specific definition source (Terminologia Anatomica based) would be better.
- One id in the male part table (`UBERON:0010140`) is not a term in the bundled Uberon file. Reported here, not changed.
- 30 organ file names used by the part tables have no object in the release (for example gallbladder, vagina, vertebrae, knee ligaments). Those parts show the whole-body model's credits instead, and the app says so.
- Six rows of the female part table name parts the model does not hold (pubis and ischium with their bone layers). One row per donor has a name and nothing else (`VH_M_vertebral_column`, `VH_F_vertebra`). One female row (`VH_F_gingiva`) names the male mouth file. Reported here, not patched.
- Tissue: with v2.6 every one of the 248 table rows matches its drawing, 206 letter for letter and 42 only when letter case is ignored (mouth glands, hair follicle, one liver and one spleen row). The 42 are highlighted and flagged. The 2D table also still lists two pancreas drawings the release no longer holds (58 rows). **To do:** report the case differences and the stale rows upstream.

## 6. One body per sex

- The male and female models each come from one donor of the Visible Human Project. They show two real bodies, not an average human. Normal variation, age and body size are not covered.

## 7. Licenses still unverified (from the report)

- Visible Heart Lab and NIH 3D heart models, cellPACK, each Dundee Sketchfab model: license not stated or varies. None of these is used in the atlas.
- SPL atlases: software-style license, commercial use not judged. Not used.
- Z-Anatomy and Open3Dmodel are CC BY-SA. Using them would make derived models share-alike. Not used, to keep the atlas data under CC BY 4.0 and CC0 only.

## 8. Not included on purpose

- AlphaFold models are predictions, not measurements. Left out until a clear "predicted" label and confidence colouring are designed.
- No text in the atlas was written from memory. Where a source has no description, the atlas shows none.

## 9. Checks nobody has done yet

- A look at the atlas in real desktop and phone browsers by a person (see the README for what was machine-checked).
- Touch use, a screen reader and a real keyboard. The scan slices, the cut plane, the keyboard control and the focus marks were exercised only by script in headless Chromium.
- A review of labels by someone trained in anatomy.
- A look at the scan pieces by someone who can read kidney tissue: which structures are visible, and whether the zoom contains a cortical collecting duct, the tubule the journey's drawing shows.
- Performance of the largest tissue illustrations (up to 9.8 MB SVG) on phones, of the bodies (6.9 to 7.8 million triangles per donor; BodyParts3D up to 26.3 million with every group on) and of the scan pieces (7 to 17 MB each).
- The BodyParts3D body was only looked at in one headless screenshot (upright, facing the camera). Nobody has checked its parts against an anatomy reference.

## 10. The body is not a complete anatomy

- The two donor bodies show what the HuBMAP Human Reference Atlas v2.6 has modelled, and nothing else. v2.6 adds mouth, vertebrae, intervertebral disks and omentum, but still has no skull, ribs, arm or hand bones, stomach, and only a few muscles.
- **Filled 2026-12-18 with BodyParts3D 3.0 as a third, separate body** (button "BodyParts3D"): 934 part shapes, 26.3 million triangles, with the skull bones, ribs, arm and hand bones, teeth, stomach, adrenal glands and 414 muscle parts. It is not merged into the donor bodies and not aligned with them: it is another body, in its own coordinates. Muscles and skin load only when switched on.
- What is known about this body's limits, from its own release note: organs might overlap or leave gaps, tube-shaped organs such as vessels and the trachea are solid, and its part-of table was made semi-automatically. The meshes are the source's "polygon reduction rate 95%" set, the most detailed one it publishes, so they are coarser than the donor meshes in places. 34 triangles have two identical corners in the source and are not drawn.
- **Not verified:** the files were read from a copy on GitHub whose owner converted OBJ to STL. They were not compared with the archive's own download (the archive site was not opened during the build). The copy's license file says CC BY-SA 2.1 Japan; the research recorded the archive's license page as CC BY 4.0. The stricter one is followed (`RULES.md` rule 5, `ATTRIBUTION.md`). **To do:** download the OBJ set from the archive, compare, and settle which license applies.
- Grouping by system uses only the source's part-of table; 70 parts sit under several systems and are shown as their own group. The groups a part belongs to are shown on the part.
- **BodyParts3D license, checked 2026-12-22.** The [archive page](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html) now offers the database under CC BY 4.0 (page updated 2025-02-27). The files here are release 3.0 from a copy whose license file says CC BY-SA 2.1 Japan, so they stay share-alike. **To do:** download the archive's own current files, compare them, and if they are the same parts, rebuild the body from them under CC BY 4.0.
- Z-Anatomy and Open3Dmodel were not used. The research records both as share-alike works based on BodyParts3D, and Z-Anatomy as a Blender file with some parts under non-commercial terms. BodyParts3D itself is their common source, so it was taken directly.
- **To do:** a rule for showing a BodyParts3D part beside a donor organ (they are different bodies, so any overlay would need a stated registration method). No link from BodyParts3D parts to the tissue drawings exists, because its parts carry FMA ids and the drawings are keyed by Uberon ids.

## 11. A journey with evidence at every step

- **Built 2026-12-18 for the kidney:** whole body, urinary system, kidney, whole-kidney scan, 10 µm piece, 2.5 µm piece, drawing of the cortical collecting duct, its principal cell, and a measured structure of aquaporin-2. Each transition is stored in `data/catalog/journey.json` with source and target, a relationship label, the basis for it, source, version, DOI or record address, specimen ids, and empty reviewer and review date fields. `tests/check-data.mjs` checks that every step exists in the catalogs and that the table lists the marker for that cell type.
- **How strong each link is:** body to scan is "different specimen, same anatomy" (the organ id only; the scan is of another donor). The three scan pieces are "same specimen" (one donor id; the 2.5 µm piece is cut from the same volume as the 10 µm piece). Scan to drawing is "illustration": the drawing shows typical tissue, and nothing says the scanned cube contains that tubule. Cell to molecule is "related molecular example": the HRA kidney table names AQP2 as a marker of that cell type, and the structure is of human aquaporin-2, not of protein from any donor here.
- **Missing, and named at the end of the journey:** microscopy of a matching human kidney cell (the atlas bundles none, and the cell libraries it links to were not searched for one); one specimen behind all steps; the position of the zoom inside the whole kidney (open point 14); review by an anatomist.
- **Not continuous:** the journey moves between separate views. A continuous zoom would need a validated registration between the levels, and none exists here.
- **To do:** search the open cell libraries for a human kidney collecting duct or other renal epithelial cell with a DOI and license; find a reviewer and fill the review fields; repeat the route for two more organs once their scans and marker tables are chosen.

## 12. What a link does not keep

- A copied link restores the body, the selected part, the exact camera and the tissue cell group. It does not keep which systems are switched off, parts hidden by hand, the pull-apart slider, the cut plane, the slice positions in a scan piece or the molecule display mode. **To do:** decide whether these belong in the address.

## 13. Cell markers and marker structures

- **Now:** each of the 20 cell types in the eight kidney drawings lists the gene and protein markers that the HRA kidney table v1.9 gives (78 rows, 65 cell types; doi:10.48539/HBM743.MJQV.789), with the table's references and its own warning: these are predicted markers and a guide, and one marker alone is not enough to name a cell type.
- Four markers link to a measured human structure: AQP2 (4NEF), AQP1 (4CSK), UMOD (6TQK), CDH1 (2O72). A link was made only where the table's gene id, the HGNC record of that id and the RCSB entry page give the same UniProt accession (all read 2026-12-18 through a page reader; the HGNC data service and the RCSB file server could not be reached from the build environment's shell).
- **Missing:** markers for the 19 drawings of other organs (the release has a table per organ; only the kidney table was read); structures for the other kidney markers (not searched one by one); where in the cell each protein sits; expression systems of the structures.
- **To do:** run `pipeline/build-markers.mjs` for the other organs' tables; choose structures entry by entry with the same three-way id check.

## 14. Where the zoom lies in the whole kidney

- The Human Organ Atlas publishes a transform between the whole-kidney scan and the zoom VOI-04. It is stored unchanged in `data/catalog/scans.json` and **not used**: its convention (which volume it maps, in which units, about which origin) was read only from a viewer link and not verified. So the whole-kidney view draws no box for the zoom.
- The 2.5 µm piece is cut from the same volume as the 10 µm piece, so that box is exact and is drawn.
- **To do:** verify the transform against the source's own viewer or its paper (doi:10.1126/sciadv.adz2240), then draw the box and label it with the method.

## 15. Directions and an orientation marker

- No view names left, right, front or back, and there is no orientation marker. The catalogs record only an up axis for each body model, and the scan data read here states no anatomical direction for its axes. Sides are counted in `research/coverage.md` only where a part's own name or label states one.
- The cut plane is therefore named by model axis ("across the height", "model's x axis", "model's z axis").
- **To do:** find a source statement of each model's axis convention (HRA reference organ documentation, the BodyParts3D release note, the scan metadata), then add a marker and direction names.

## 16. What the audit asked for and is not built

- A lighter first screen. The app still loads the whole donor body first (about 7 million triangles).
- A whole measured cell and a confirmed renal collecting duct cell (open points 2 and 11).
- A continuous, registered zoom between levels (open points 11 and 14).
- A second fully reviewed organ-specific marker chain. The new pancreas route has independent data at several scales. The blood route starts at marrow.
- The HRA 3D kidney glomerulus model (new in v2.6). It was opened and not bundled: its parts carry no ontology links, its units are not stated, and its description field in the release reads "TODO".
- **Partly filled 2026-12-22:** the 3D cut of a whole organ has a display level. A contrast control for the HiP-CT scan slices is still open. They use the fixed display window of the source's viewer link.
- Reviewer sign-off on any link.
- **Decisions that stay with the owner:** a license for the atlas code, making the repository public, and publishing a site.

## 17. Coverage is a count, not completeness

- `research/coverage.md` counts, per body and organ system, the parts, shapes, labels, ids, definitions, stated sides and linked drawings. Each body is counted by itself.
- It does not say how complete a body is against human anatomy as a whole. That needs a standard list to compare with (Terminologia Anatomica or the FMA part hierarchy), and none is bundled.
- **To do:** choose the reference list, check its license, and add a "listed but not modelled" column per system.

## Regional model and study content · 19 December 2026

- The upstream gluteus maximus entry targeted the sciatic nerve while its own note named the inferior gluteal nerve. The modified version removes the false edge from reverse links and questions and gives a sourced text-only explanation. See the [Texas Tech lower limb table](https://anatomy.ttuhscep.edu/anatomytables/muscles_lowerlimb.html) and [NCBI Bookshelf](https://www.ncbi.nlm.nih.gov/books/NBK558966/).
- The original export put `Ciliary body-curve.l` more than 3 model metres in front of the body. Its paired curve lacked a usable evaluated polygon surface during comparison. Both are excluded. Blender also reported an oesophagus dependency cycle during import. The export records 39 questionable attachment parents. None is in the 96 distributed patches. Laterality and exact insertion boundaries still need independent anatomical review.
- [Upper](https://anatomy.ttuhscep.edu/anatomytables/muscles_upperlimb.html) and [lower](https://anatomy.ttuhscep.edu/anatomytables/muscles_lowerlimb.html) limb tables give a second reference for 61 specific motor pairs recorded in the viewer. The [biceps source](https://www.ncbi.nlm.nih.gov/books/NBK482410/) also covers the two origins and insertion. Unmatched terms, variants, grouped structures, roots and clinical claims remain unreviewed. For example, deep radial branch and posterior interosseous terminology requires care. All 649 retained study entries are still marked draft.
- `Lateral temporomandibular ligament.l` has a world x range of −60.2 to −46.2 mm. Its `.r` mate lies at +46.2 to +60.2 mm. These conflict with paired left and right parts elsewhere in the model. Both are marked disputed and left out of side-specific filters pending review. Six unsuffixed parts have an explicitly named opposite mate and compatible surface bounds. The derived side is identified as inferred. `data/catalog/regional.json` lists all six.

## Audit update · 19 December 2026

This update supersedes earlier notes on unused Z-Anatomy geometry, kidney-only tables and scan availability. The [current coverage report](coverage.md) and [claim register](evidence.json) distinguish source relationships from reviewed statements. The 37 HuBMAP tables and five crosswalks are searchable. A row can describe a parent nerve, its branch or an anatomical group. Grouped rows cannot resolve every motor branch.

- **Foot anatomy.** The [plantar ultrasound review](https://pmc.ncbi.nlm.nih.gov/articles/PMC10508328/) supports layered plantar anatomy. [Heel loading measurements](https://pubmed.ncbi.nlm.nih.gov/24504425/) support deformation in walking. The [demo code](https://github.com/azakhary/humanoit/blob/29ef3b4d429ff6211194d36fe369158e784d0e1c/src/extremities/foot-anatomy.js) uses changes in path length as animation cues. Its [optional foot packages](https://github.com/azakhary/humanoit/blob/29ef3b4d429ff6211194d36fe369158e784d0e1c/docs/packages.md#footsie-2) require private inputs. No independently validated human force predictions or complete tissue inventory for this rendering were established here. Obtain openly licensed registered soft-tissue images, segmented heel compartments, validation data under known loading and documented uncertainty before displaying forces.
- **Conflicting interpretation.** For record 304 of the peripheral nerve crosswalk, compare [PMID 15108336](https://pubmed.ncbi.nlm.nih.gov/15108336/) with [PMID 15768415](https://pubmed.ncbi.nlm.nih.gov/15768415/). The first study concerns the first dorsal interosseous. The second publication raises volume conduction. Neither establishes uniform direct innervation of all dorsal interossei. Seek branch-tracing dissection evidence before assigning a general direct motor edge.
- **Unresolved model labels.** The upstream mesh identifiers `?x.l`, `?x.r` and `????????` have no reliable anatomical names. Their layers and position are insufficient for naming them. The two lateral temporomandibular ligament suffixes conflict with the side implied by the export coordinates. Keep the identifiers, withhold side assertions and seek upstream corrections. Technical checks of mesh positions do not amount to expert identification.
- **Mapping backlog.** Prioritize missing surface matches for nerve branches, muscle heads and bones. Check the original row and reference model before adding a mapping. Exact ID matches describe a shared concept only. Repeat names and terms at different granularity make percentages of total anatomy misleading. Use `atlas_gaps` to retrieve individual examples.

## Organ tree and cardiac modeling

- The regional tree groups supplied meshes for retrieval. The eight raw layer fields differ from the regional teaching viewer's nine display layers. Primary region and label-based groups do not establish exclusivity, anatomical containment or completeness. Validate remaining branch and side assignments against source ontologies before adding more.
- A whole isolated display is the union of the selected source surfaces. Record missing structures as gaps. VOXEL-MAN edge flags, distinct donor frames, CT label uncertainty and observer variability remain visible limitations. The four-chamber simulation mesh contains artificial boundaries. Independent leaflet reconstructions cannot be inserted without evidence of registration.
- The ten-phase replay represents one automatically segmented series. The simulated HCM traces belong to a separate model. Neither supports claims about individual function or spatial blood velocity. Obtain a suitably licensed, paired anatomical and flow acquisition before linking those displays.
- Keep [Humanoit](https://github.com/azakhary/humanoit) for future evaluation. [EasyAnat](https://easyanat.com/) informed tree usability. Neither served as a data source for these meshes. See [the independent references](../ATTRIBUTION.md#isolated-organs-and-cardiac-studies).

## Motion study checks

- [Walking](gait.md) has 32 actual coordinate columns including time despite a 40-column header. Two dependent knee columns conflict with the units header. Use the 29 independent coordinates and the model couplers. The toes are welded for this example, EMG laterality is unspecified and five bilateral moment-arm candidates failed the numerical screen. Keep those exclusions until checked against the original acquisition and model.
- [Blood velocity](flow.md) uses the complete middle repeat of the inlet series because of a missing first row. Confirm the 3D mask origin with the depositor. Across 18 plausible placements, peak mean speed varies from 30.07 to 33.49 cm/s. Do not infer named branches, forward direction, cardiac output or a patient diagnosis from these plots.
- [OpenHSV](voice.md) has a 2020 title card and a 2021 publication. Capture timing is inferred from the publication. Use the media timestamps for replay. A fixed window of brightness is sensitive to camera motion and lighting. Area requires independent contours or validated segmentation.

## New limits to preserve

- In [torso CT](ct-atlas.md) twelve labels changed between 2.0.0 and 2.0.1 with unchanged CT. Preserve revision 2.0.1 and distinguish 20 clipped structures. The one C5 voxel cannot establish vertebral morphology. Seven groups aid navigation only. Mask overlaps preclude adding all label volumes to estimate total tissue volume.
- The [running example](running.md) model mass differs from the participant mass in the cited paper. Verify trial identity before quoting speed, participant attributes or capture frequency. Five historical aliases were checked geometrically. Two talus surfaces are missing. Three bilateral moment-arm candidates failed the derivative screen. Knee flexion uses negative angles.
- The [squat example](squat.md) contains a stray walking comment. The selected interval follows the squat script and trajectory. Dependent knee columns conflict with the degree header. Use the model couplers. Eight bilateral moment-arm candidates failed the screen. There are no measured forces in this study.
- The [cardiac video](scope-heart.md) shows a beating heart on bypass during surgery. Camera timing, exact cycle boundaries and correspondence with any atlas model are unknown. Never infer a pulse or register the video to a separate CT.

## Brain and airway uncertainties

The [CHUV release](brain-mri.md) states CC BY 4.0 but gives no participant-specific publication consent statement. Keep imagery limited to the masked intracranial derivative. Its automated atlas assignments include 75 masks with multiple components and five labels smaller than 100 voxels. Check the masks independently before using boundaries in quantitative research.

[The bronchus](airway.md) is a clinical case. The article identifies inspiration and expiration in Fig. 3. The nearest video frames are calculated, with very similar neighboring images. The source provides no frame labels, capture clock, pressure trace or calibrated area for those matches.

### Eye motion

[The pupil experiment](pupil.md) now supplies measured camera-mask area for ten presentations. Luminance assignment, hardware latency and any correction history are unresolved. Acquire time-synchronized stimulus measurements and calibration targets before inferring physical diameter, reflex latency or dose response. The separate optical model has no registration to this participant.

## Dissection coverage

The [16 registered views](dissection.md) reuse the same donor and existing mesh data. Confirm unknown labels, tissue preservation effects and segmentation uncertainty from source documentation before assigning physiological meaning. The pelvic scene includes partial structures. In the spine scene, gray and white matter have different extents. Keep the scan-boundary flags and avoid inferring continuity.

## Kinematic trajectories

[Marker differences](trajectory.md) describe agreement between observed skin marker positions and the corresponding sites in the residual-reduced model. Independent bone tracking would be needed to assess actual skeletal pose errors. The running and squat studies have no equivalent measurement pairs.

## Whole-organ scans and shoulder motion

- The nine [whole-organ scans](organ-scans.md) carry no labels and no stated body directions. Ask the Human Organ Atlas for orientation records before naming left, right or any structure. A left lung scan (10.15151/ESRF-DC-572196058) has no license entry in DataCite. Recheck it before use.
- The source publishes much finer zoom scans of several of these organs. A checked transform between zoom and whole organ is needed before showing a position.
- The [shoulder study](shoulder.md) covers one participant in full. The [expanded release](https://doi.org/10.5281/zenodo.10972005) may add more activities. Compare its format and participants first. Cartilage thickness, contact and ligament length were not measured.

## Blue areas in hollow organs

- Seven [VOXEL-MAN models](textures.md#flat-blue-areas) contain flat blue samples inside their labels, most of all the trachea, caecum and colon. Confirm in the 1996 technical report of the Visible Human Male (10.1136/jamia.1996.96236280) or with the VOXEL-MAN authors whether this is the embedding medium. Only the abstract was available on 2026-12-22. Until then do not name the substance as fact, and do not read these areas as lining, contents or blood.

## Navigation

- The [menu structure](navigation.md) rests on general usability studies and one anatomy trial. Test it with people who learn or teach anatomy.

## Organ pages

Written on 2026-12-23 for the [pages of the heart, lungs, spine, ear and muscle](organ-pages.md).

- **Texts that need an expert.** Every statement now has a [published source](organ-page-statements.md). An expert should still read the steps of the heart rhythms first, because people learn from them. The [open points](organ-pages.md#waiting-for-an-expert-or-a-better-source) are listed too.
- **Abstract only.** Six papers and the original of Greenwood could not be read in full. Their list says “abstract”. Compare the ages between 20 and 80 in Brinjikji and colleagues before drawing them.
- **Candidates with an open license, not downloaded.** Human cardiac actin with myosin (PDB 8ZI9, CC0, unpublished) and the human cardiac thin filament on rabbit actin (PDB 6KN8) would fill the gap between heart wall and molecule. Zenodo 10639392 holds beating heart MRI of 15 healthy volunteers with outlines, CC BY 4.0, 7.6 GB. The supplement of Breen and colleagues holds the course of bending at each level, CC BY.
- **Recordings not found under an open license.** Single vertebrae of one person moving, the inner ear moving, ultrasound clips of the heart, gray CT of a beating heart with labels, a human heart muscle cell, human hair cells and cells of a human disc.
- **Vessel in the blood flow view.** The source outlines one volume and does not name the vessel. The page says that it is unknown.
- **Spine gradings.** One radiologist graded the discs. A second reading would show how much two readers differ.
- **Three ears without a surface.** F12, T03 and T08 have label volumes at the source. Surfaces could be computed from them.
- **Quizzes.** Nobody has tested yet whether people learn from them.
