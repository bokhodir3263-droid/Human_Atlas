# Human Atlas · Remaining work

20 December 2026 · [Revision 0b7251c](https://github.com/bokhodir3263-droid/Human_Atlas/tree/main/) · Plugin 1.11.0

[Atlas](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/regional/all) · [Visual tour](https://bokhodir3263-droid.github.io/Human_Atlas/docs/tour/) · [Search this review](https://bokhodir3263-droid.github.io/Human_Atlas/docs/review/)

This review covers known unfinished work, open evidence questions and release choices for the stated project goals. A complete inventory of human anatomy has yet to be adopted. No general percentage of anatomical completeness can be calculated.

## How to read the counts

- **192 of 223 top-level organ entries have only one surface.** The agent returns a central section when asked to separate them. The 31 multi-surface entries include 16 grouped dissections that reuse existing surfaces. The collection contains multiple observations and regions of the same anatomy.

- **5,873 reference gaps** comprise 4,107 unmatched structure IDs, 1,125 cell IDs without a matching drawing and 641 identifier issues. Scope is the exact HuBMAP comparison with HRA and BodyParts3D surfaces and HRA drawings. It excludes the regional mesh set. An unmatched concept can still be visible in another source.

- **2,001 body nodes have incomplete metadata.** This separate list includes grouping nodes. Missing fields may overlap with the reference comparison. Do not sum the two lists.

[Organ entries](organ-models.csv) · [All mapping rows](mapping-gaps.csv) · [Body node details](body-metadata.csv) · [Work items](work.csv) · [Regional flags](regional-flags.csv)

## Anatomy and dissection

### 1. Separate parts in every model · Partial

Only 31 of 223 top-level entries indexed as organs have multiple surfaces. Of these, 16 are regional sets. For the remaining 192 entries the agent substitutes a middle cut. More independently labeled surfaces are needed to show individual interiors.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/sio-heart-and-pericardium?spread=100&yaw=42&pitch=19) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/docs/agents.md)

### 2. Complete organs in context · Partial

Isolation shows the available source shapes. Vessels, ducts, layers, attachments and internal compartments are unevenly represented. A selected branch can combine structures that share a region. Each whole organ needs a checked inventory of present and absent parts.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/regional/all) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/coverage.md)

### 3. One aligned human body · Missing

The two HuBMAP donor bodies, BodyParts3D, regional meshes and organ studies use separate coordinate systems. Skull, ribs, arms and stomach appear in other models but are absent from the two HuBMAP bodies. No validated transform connects all the references.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/body/bp3d) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/README.md)

### 4. Full individual nerve paths · Partial

A visible nerve or a source row does not guarantee a trace from root to terminal branch and muscle. Verify branch names, laterality, target muscles and variants. The 1,094 structure IDs in the peripheral nervous system table have no exact links in the two compared surface libraries. The regional nerve meshes sit outside that comparison.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/reference/peripheral-nervous-system/12) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/coverage.md)

### 5. Vessels and drainage · Partial

Small branches, venous and lymphatic drainage, vessel walls and lumens are incomplete. Some tubes in BodyParts3D are represented as solid shapes. Complete vessel trees need labeled paths and checked junctions.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/regional/all) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/further-research.md)

### 6. Soft tissue and attachments · Partial

Fascia, fat compartments, cartilage, ligaments, tendons, individual muscle heads and insertion boundaries lack systematic coverage. All 96 regional attachment patches cover the left upper limb. Verify the other limbs and trunk, including left and right assignments.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/anatomy) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/coverage.md)

### 7. Foot mechanics · Missing

The layer viewer lacks a separately validated heel fat pad and a dynamic, loaded whole foot. Comparable open scans at known loads and independent force measurements are needed. Public Humanoit material leaves its tissue completeness unresolved.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/lab/left-foot) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/evidence-review.md)

### 8. Solid cuts and surface quality · Partial

Clipping a boundary mesh can leave an open shell. Only some studies have aligned tissue samples or labels for the cut. Check thin branches, overlapping surfaces, open edges and fine detail against the source before smoothing or filling them.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/ct-heart?axis=z&cut=50) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/functional-atlas.md)

### 9. Body variation · Missing

The reference donors are individuals. Coverage of age, body size, variants and population differences remains too limited to describe a representative range.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/body/female) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/further-research.md)

## Moving organs and blood

### 10. True color through motion · Missing

The 169 frozen-specimen entries and 16 dissection sets reuse one donor. Real color recordings exist separately. No color sequence is mapped onto a complete moving 3D heart, lung or eye from the same acquisition. Surface colors are sampled and interpolated. Use the image plane for stored pixel values.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/sio-set-chest?voxel=360,196,189&enlarge=1) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/textures.md)

### 11. Complete beating heart · Partial

The moving heart has five regions in ten gated phases. The 24-part CT heart has valve planes. Thirty separate open-valve reconstructions are observer views. The cine MRI follows one left atrial cavity. There is no single recording of moving leaflets, chamber walls, electrical timing and flow in one heart.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/beat?play=1) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/cardiac-sections.md)

### 12. Whole-body circulation · Missing

One MRI-derived inlet plane and one fixed 3D flow region provide local velocities. They do not cover the complete pulmonary or systemic circulation. Cardiac simulation traces and ECG records are independent. No validated whole-body pressure, perfusion or flow solution is connected to the body tree.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/inlet-flow?probe=12&frame=3) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/flow.md)

### 13. MRI flow alignment and timing · Unverified

The mask and velocity grids have different sizes. Eighteen placements preserve all labels. Confirm the mask origin, anatomical axes, vessel identity and actual phase times. A fixed point gives local speed, without tracking a cell or measuring stroke volume.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/cmr-flow?probe=517&frame=5) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/flow.md)

### 14. Breathing mechanics · Partial

The MRI example follows two lung envelopes. Respiratory CT has six structures per phase from one clinical case. Matched diaphragm mechanics, detailed airway motion, measured airflow, pressure, ventilation and gas exchange remain outside these studies.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/ct-breath?sections=1&play=1) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/breath-images.md)

### 15. Moving eyes · Partial

The optical model has four surfaces and 17 focus settings. The independent pupil recording measures pixel area. There is no shared calibration for physical diameter, stimulus brightness or response delay. Eye muscles, binocular gaze and eyelid mechanics still need measurements.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/pupil?frame=100&play=1) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/pupil.md)

### 16. Other functioning organs · Missing

The organ library lacks comparable validated motion studies for most organs. Examples include stomach and intestinal contractions, bladder filling and emptying, renal filtration and liver perfusion. Each needs its own open data, time base and uncertainty record.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/sio-set-abdomen) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/coverage.md)

### 17. Clinical recordings · Unverified

The surgical clip shows the left atrial appendage during bypass. Its cycle timing and spatial correspondence are unknown. Airway frame matches are approximate. Vocal-fold brightness depends on lighting and camera motion. Calibrated dimensions and tissue contours remain unavailable.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/voice) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/voice.md)

## Whole-body biomechanics

### 18. Interactive mechanics · Partial

Walking, running and squatting replay fitted trials. The 991 channels do not create a general solver for arbitrary poses, loads, balance, collisions, activation, fatigue, organ deformation or joint contact forces. More tasks and participants need independent validation.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/gait?play=1) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/trajectory.md)

### 19. Walking validation · Unverified

Only walking includes observed marker tracks. Marker fit is about 30.8 mm RMS. Bone tracking would be needed to measure skeletal error. Welded toes, coordinate header conflicts, uncertain EMG side and five excluded moment-arm candidates remain limits.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/gait?metric=fit_R.Knee&frame=62) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/gait.md)

### 20. Running validation · Unverified

The trial identity and mass discrepancy remain unresolved. Both talus surfaces are missing. Three moment-arm candidates failed numerical checks. Confirm recording provenance and independent point tracks before interpreting performance.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/running?frame=110) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/running.md)

### 21. Squat validation · Unverified

There are no measured ground forces or paired marker tracks in this example. Knee-coordinate conventions need care. Eight moment-arm candidates remain excluded. Independent kinetics and tracking are still needed.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/squat?frame=76) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/squat.md)

## Imaging and scale

### 22. Complete body scans · Partial

The female CT runs from head to feet, the male CT ends at the thighs, and the field clips some lateral anatomy. The viewer uses reduced context and selected native sections. Neither series gives a fully segmented, aligned whole-body CT, MRI and color stack.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/sections/F/chest) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/coverage.md)

### 23. Torso segmentation · Unverified

Twenty of 109 labels meet the scan edge. C5 is represented by one voxel. Some masks overlap. Review truncated anatomy and version changes before quantifying structures or adding label volumes.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/ct-atlas?sections=1) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/ct-atlas.md)

### 24. Brain segmentation · Unverified

The MRI covers masked intracranial tissue. The 193 automated labels include 75 with multiple components and five under 100 voxels. Boundary review and a validated bridge to the body and nerve maps remain outstanding.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/brain-mri?sections=1) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/brain-mri.md)

### 25. Orientation and measurement · Partial

Some views depend on file axes. Establish anatomical directions and calibration for each source. Enlarging an 8-bit slice cannot recover clipped information. Frozen CT codes are display values. Distances describe the study grid and fixed voxels do not track tissue through motion.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/brain-mri?voxel=160,143,114&enlarge=1&mag=4) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/scan-probe.md)

### 26. Body-to-atom zoom · Missing

The kidney, pancreas and blood paths change specimens, scales or evidence types. Continuous spatial zoom requires verified transformations, shared landmarks and error estimates at each step. The kidney route has zero independently reviewed transitions out of eight.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/learn/kidney) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/coverage.md)

### 27. Kidney microstructure · Partial

Three HiP-CT pieces come from one kidney. Only the two fine volumes have a verified spatial relationship. Whole-kidney placement of VOI-04, tissue labels, confirmation of a collecting duct, full-resolution streaming and adjustable source windowing remain open.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/scan) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/further-research.md)

### 28. Tissue and cell volumes · Partial

Twenty-seven tissue diagrams cover twelve organs. Additional organs need measured 3D regions and labeled volumes. The candidate glomerulus lacks verified units and links. One HeLa subvolume with two organelle annotations cannot supply a complete cell, a matching renal cell or a matched pancreatic cell.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/microscope/em) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/atlas-implementation.md)

### 29. Cell identity and marker coverage · Partial

Reference tables are searchable across organs. Direct cell-to-marker-to-structure checks cover four kidney marker proteins. Other drawings, protein localization, expression systems and stain-to-cell assignments still require curated matches and review.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/tissue) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/further-research.md)

### 30. Molecular library · Partial

Ten structures are available offline. Broader assemblies, ligands and protein families need curation. The DNA fragment is synthetic. Verify chain origin, experimental quality, assemblies, missing residues and expression hosts. Predicted structures would require a distinct confidence display if added.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/molecule/4HHB/4431) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/README.md)

## Evidence and source quality

### 31. A defensible completeness measure · Missing

There is no exhaustive licensed list of the expected structures by side and level of detail. The counts in this report measure entries and exact identifier matches. They cannot be converted into a percentage of the human body completed.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/reference/gaps) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/coverage.md)

### 32. Names and definitions · Partial

The male and female HuBMAP references lack 277 and 281 source labels. Many brain nodes, group names and FMA definitions remain unresolved. BodyParts3D has no direct links to the tissue drawings. Exact mapping needs source-level checks, including synonyms and side.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/reference/gaps) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/further-research.md)

### 33. Inconsistent upstream records · Unverified

Six female pubis and ischium rows have no model nodes. Some organ credit files are absent. One ontology term is missing, and some mouth and vertebral entries conflict. Forty-two tissue matches depend on letter case. Stale pancreas rows need an upstream check.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/reference) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/further-research.md)

### 34. Regional mesh issues · Unverified

Three mesh names are unknown. Two jaw ligament sides conflict with geometry. Six sides are inferred. Two ciliary curves are quarantined. Sixteen renal and inner-ear components were excluded by license from this model. Obtain compatible replacements or retain the exclusion.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/anatomy) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/further-research.md)

### 35. Teaching review · Unverified

The regional material includes 273 profiles, 201 draft relationships and 448 draft notes. Thirteen individual evidence checks leave two unresolved questions, including the disputed foot motor branch. An independent anatomy review of the labels, quiz, links and variants remains open.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/reference/checks) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/evidence-review.md)

### 36. Source provenance and reuse · Unverified

Compare the BodyParts3D conversion with its original archive and clarify the version-specific license. Preserve distinct share-alike and other component terms. Several proposed third-party libraries still lack verified reuse permission or accessible source material.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/research) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/ATTRIBUTION.md)

## Usability, agents and release

### 37. Tree and search coverage · Partial

Controls depend on the active source. A browser grouping can imply more detail than its meshes support. Many reference rows cannot take you directly to a matching 3D part. Preserve exact labels and make missing links, partial organs and alternative sources easier to find.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/regional/all) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/further-research.md)

### 38. Cross-view navigation · Partial

Bookmarks, camera links and saved studies exist. Verify repeatable restore across every mode and visibility setting. Linked comparison across arbitrary 3D sources requires registration. More guided paths and tests with beginners, educators and specialists are still needed.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/compare/pancreas/islet) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/atlas-implementation.md)

### 39. Mobile and accessibility · Unverified

Automated Chrome layouts and key sequences cover a range of widths. Physical phones, tablets, sustained touch gestures, real keyboards, screen readers, other browsers and independent usability sessions still need testing.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/regional/all) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/README.md)

### 40. Speed and memory · Unverified

The software-rendered enlarged torso CT benchmark still measured 162.9 ms to the next animation callback. Test cold startup, peak memory, frame times, fine-structure retention and recovery on low-end GPUs and phones. Large body meshes and tissue SVGs remain stress cases.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/ct-atlas?voxel=130,299,146&enlarge=1) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/scan-probe.md)

### 41. Agent controls and installation · Partial

The plugin controls its own paired 3D tab. It cannot take over arbitrary existing tabs. Full rendering requires a registered checkout, a local browser and WebGL2. Controls for every other workspace are incomplete. The installed search snapshot must be refreshed after updates.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/regional/all) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/docs/agents.md)

### 42. Distribution and release decisions · Decision

Decided on 22 December 2026. Own code is under Apache 2.0 with a credit notice, own documents are under CC BY 4.0, and share-alike parts are a separate package. A release script and [guide](../release.md) are ready. Publishing the repository, a hosted build and a plugin listing remain owner decisions.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/research) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/README.md)

### 43. Documentation consistency · Partial

Some older research notes describe past releases. Offline molecules, regional geometry, additional scans and motion studies have since shipped. The design notes still say 22 modes while the chooser has 23. Reconcile these documents with the current catalogs.

[Inspect](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/research) · [Project notes](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/README.md)

## Regional exclusions and uncertainties

These flags apply to the Z-Anatomy export. Some of the same structures occur in other sources. See the [regional catalog](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/data/catalog/regional.json) and [attribution](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/ATTRIBUTION.md).

**License exclusion** · Anterior branch of renal artery.l, Anterior branch of renal artery.r, Cochlea.l, Cochlea.r, Intrarenal arteries of left kidney, Intrarenal arteries of right kidney, Intrarenal veins of left kidney, Intrarenal veins of right kidney, Kidney.l, Kidney.r, Posterior branch of renal artery.l, Posterior branch of renal artery.r, Renal pelvis.l, Renal pelvis.r, Vestibule.l, Vestibule.r

**Geometry quarantine** · Ciliary body-curve.l, Ciliary body-curve.r

**Side disputed** · Lateral temporomandibular ligament.l, Lateral temporomandibular ligament.r

**Side inferred** · Intra-articular ligament of head of rib (left), Ulnopisiform ligament (right), Iliocostalis colli muscle (left), Descending branch of lateral circumflex femoral artery (right), Cochlear nerve (right), Common plantar digital branches of medial plantar nerve (right)

**Name unresolved** · ?x.l, ?x.r, ????????

## Claim-level evidence review

The claim register contains 13 targeted checks. The following two questions remain unresolved. They concern a demonstration and a particular disputed link. No independent clinical or anatomical sign-off has been recorded.

[Does the demo reproduce every tissue in a human foot?](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/reference/checks/foot-completeness)

[Does the deep fibular nerve directly supply the first dorsal interosseous of the foot?](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/reference/checks/dorsal-interosseous)

## Method

The audit reads the exact commit above, the plugin’s full tree and separation requests, the 42-table HuBMAP v2.6 reference catalog, the three body metadata catalogs and the project’s study notes. Counts are exact within these files. Organ separation is checked at the command level. Individual geometry and biological accuracy require separate validation.

[Model coverage](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/coverage.md) · [Open points](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/research/further-research.md) · [Source credits and licenses](https://github.com/bokhodir3263-droid/Human_Atlas/blob/main/ATTRIBUTION.md)
