# One page per organ

The [organ pages](../app/js/explore-data.mjs) gather what the atlas holds about the heart, lungs, spine, inner ear, eye and muscle. Every page has the same five parts: Look, Cut, Move, Zoom in and Practise. A view that already existed elsewhere opens inside the page. The files are built by [build-organ-pages.py](../pipeline/build-organ-pages.py) and [pack-organ-pages.mjs](../pipeline/pack-organ-pages.mjs) and listed with their checksums in [organ-pages.json](../data/catalog/organ-pages.json).

No anatomist, radiologist or cardiologist has checked these pages. Every statement names a published source. [How a review works](#reviews) is described below.

## New recordings

| Page | Source and license | What the atlas took | What it changed |
|---|---|---|---|
| Spine | [SPIDER](https://doi.org/10.5281/zenodo.8009680), van der Graaf and colleagues, CC BY 4.0. [Paper](https://doi.org/10.1038/s41597-024-03090-w) | T1 and T2 MRI, masks and gradings of 12 of 218 patients | Cropped around the spine. Gray values stored as 8 bits between percentiles 1 and 99.6. Where the T1 grid differs it is read at the T2 positions |
| Inner ear | [Wimmer and colleagues](https://doi.org/10.5281/zenodo.3355272), CC BY 4.0. [Paper](https://doi.org/10.1016/j.dib.2019.104782) | CT and micro-CT of ear F07, surfaces and landmarks of 20 ears | All ears turned into the cochlear coordinates of the authors. Volumes computed from the CT surfaces |
| Eye | [Left eye of the Human Reference Atlas](https://doi.org/10.48539/HBM525.TRWD.376), Browne and Schlehlein, CC BY 4.0, already in the atlas as part of the female body | Twenty parts of the globe, six muscles, the nerve and six vessels | [What was done](#the-eye) |
| Muscle fibre | [Caffrey and colleagues](https://doi.org/10.5281/zenodo.5873883), CC BY 4.0 | One block each from samples GT073 and GT109 with the outlines of mitochondria and Z-discs | Cropped to one size and averaged to 0.06 µm |
| Cancer cell | [OpenOrganelle jrc_hela-2](https://doi.org/10.25378/janelia.13114211), Janelia, CC BY 4.0 | Eight kinds of parts at a reduced scale and one section | Surfaces of the automatic outlines, section inverted |
| Heart rhythms | [PTB-XL 1.0.3](https://doi.org/10.13026/kfzx-aw45), Wagner and colleagues, CC BY 4.0. [Paper](https://doi.org/10.1038/s41597-020-0495-6) | Ten recordings at 100 samples a second with their reports | Signal unchanged. The atlas finds the beats itself |
| Muscle signals | [Santuz and colleagues](https://doi.org/10.5281/zenodo.6655815), CC BY 4.0. [Paper](https://doi.org/10.1371/journal.pone.0269417) | 520 trials of 215 people, 13 leg muscles | Filtered with the steps of the authors, scaled to the highest value of each trial, averaged for each person and then for each group |
| Drug on its target | [6JXT](https://www.rcsb.org/structure/6JXT), CC0. [Paper](https://doi.org/10.1021/acs.jmedchem.0c00891) | The whole entry | None |
| Myosin on actin | [8ZI9](https://www.rcsb.org/structure/8ZI9), Li and colleagues, CC0. No paper yet | The whole entry | None |
| Course of a bend | [Breen and colleagues](https://doi.org/10.3389/fbioe.2021.745837), CC BY 4.0 | Average share of four joints at every percent of the way, 127 adults | Scaled so that the four joints add up to 100% |
| Fifteen healthy hearts, rest and exercise | [Schilling and colleagues](https://doi.org/10.5281/zenodo.10639392), CC BY 4.0. [Paper](https://doi.org/10.1038/s41598-024-54164-z) | MRI films and outlines of 15 volunteers | [Listed on a page of its own](heart-films.md) |

The other views use recordings the atlas already had.

## What to keep in mind

- **Spine.** The masks were made by a computer model and corrected by hand. One radiologist with 26 years of experience graded the discs. The 12 patients were picked to show a range of grades, so they say nothing about how common a finding is. Discs are counted from below, as in the source. A name such as L4 is the usual one for that place, and some people have another number of lumbar vertebrae. The slices are thick from side to side, so cuts from other directions look coarse.
- **Inner ear.** The collection has 23 specimens. F12, T03 and T08 were published without a surface and are missing here. The shape is the hollow in the bone. It does not show the membranes and hair cells inside.
- **Eye.** One drawn left eye. It shows where the parts lie, not how eyes differ. The optical model, the pupil recording and the scan on the same page come from other people.
- **Muscle fibre.** Two samples cannot describe an age or a group. The picture of GT109 is wider than its outlines. The atlas found the place where the outlines fit best, which is an estimate. The microscope gives no direction in the body.
- **Cancer cell.** HeLa cells come from a cervical cancer. On the lung page the cell stands for a human cancer cell and not for a lung cell, and the page says so.
- **Muscle signals.** Each recording is scaled to its own highest value. The curves show when a muscle is active. They cannot compare the strength of two people or two muscles.
- **Fifteen healthy hearts.** Software drew the outlines. People corrected them at two moments of the beat, and the page marks those. The slices lie 6.6 mm apart, so the surface between them is filled in.
- **6JXT.** The structure comes from insect cells and carries changes at residues 865 to 867. It shows wild-type EGFR with osimertinib bound to cysteine 797.
- **8ZI9.** The entry names a human left ventricle as the source and says nothing about the donor. It shows one myosin head on one actin molecule, not the filaments, and leaves out the two light chains. The myosin holds no ATP, and an ADP sits in the actin. The authors give a resolution of 3.08 Å. The [validation data of the PDB](https://www.rcsb.org/structure/8ZI9) compute 3.8 Å from the half maps at the same threshold. No paper describes the sample yet, so the atlas shows it as a structure and draws no conclusion from it.

## Tilt the probe

The view cuts the labels of the [Duke heart](cardiac-sections.md) at any angle. It teaches how a flat cut relates to the heart. It is no ultrasound image, and the gray CT was not released. The three standard views are computed from the middles of the chambers:

- Four chambers: the plane that holds the long axis of the left ventricle and points to the right ventricle
- Two chambers: the first plane after a quarter turn around that axis
- Short axis: the plane square to that axis, half way along the ventricle

The [guideline of the British Society of Echocardiography](https://doi.org/10.1530/ERP-20-0026) uses the four-chamber and two-chamber views to measure the left ventricle and shows a round left and a crescent-shaped right ventricle in the short axis. [Nagre 2019](https://doi.org/10.4103/aca.ACA_88_18) describes the four-chamber and short axis views. A probe on a living chest is limited by ribs and lungs, and this model is not.

## The eye

The eye is a drawn model and the page says so on every view. Its artists worked from the Visible Human data. [The record of the model](../data/catalog/organs.json) names Angela Kruse, Christine Curcio and Jeff Messinger as its reviewers. It also says that the artists added a vessel and a finer iris, moved the optic nerve and made it twice as thick, and thinned and shifted the muscles.

[unpack-eye.mjs](../pipeline/unpack-eye.mjs) takes 36 parts out of the bundled body. The [builder](../pipeline/build-organ-pages.py) moves the middle of the globe to zero and fills the twenty closed parts into three grids: the whole eye at 0.1 mm, the back wall at 0.04 mm and the corner where the fluid drains at 0.025 mm. It stops when the volume of a filled part differs from the volume of its surface by more than 5%, or by 15% for the fine threads and folds that are drawn with small gaps. In the cut, the borders between the colours are rounded, because the steps of the grid mean nothing in a drawing. The optic nerve ends where the picture ends.

| Compared | This model | People |
|---|---|---|
| Cornea to fovea | 23.3 mm | 23.30 ± 1.10 mm in [5,707 adults](https://doi.org/10.1371/journal.pone.0211186), measured with ultrasound |
| Width of the macula | 3.9 mm | about 5.5 mm in a [review](https://doi.org/10.51329/mehdiophthal1520) |

**Which way a muscle turns the eye** comes from table 1 of [Ordon and Loba](https://doi.org/10.3389/abp.2026.17270), CC BY 4.0, and from OpenStax. The model shows the main action and turns by 25°, a value chosen to be seen. As a check, the builder works out the turn that each drawn muscle would give if it pulled in a straight line. All six agree with the published main action. The drawn superior oblique holds the globe in front of its middle, so on its own it would also turn the eye inward. The published action is outward. For that reason the page follows the paper and not the geometry.

**The scan of a whole eye** stands beside the drawing and is not aligned with it. Its record gives no directions, and its parts carry no labels. The front can be guessed from the shape, but not which way is up.

## Heart rhythms

The ECG lines are measured. The heart beside them is a drawing. It flashes the ventricles at each beat found in the recording, and every other moment is drawn. Steps taken from research name their paper on the page. Steps that only explain the drawing say so, and steps read from the recording say that too. The place of the extra connection, of the extra beats and of the pacemaker in complete block is drawn. The recordings do not contain it.

## What the pages state

Every sentence about anatomy, function or disease sits in [explore-facts.mjs](../app/js/explore-facts.mjs) with the paper behind it. The page shows the paper beneath the sentence, agents get it with the page record, and [this list](organ-page-statements.md) holds all of them. On 2026-12-24 each sentence was compared with the wording of its source. This was done by an AI assistant and does not replace a review by an expert.

What the check changed:

- The heart is called the heart of a patient. It was called a living heart, which could be read as a healthy one.
- The page no longer says that the chambers cannot be told apart without contrast dye. No source was found for that sentence.
- Steps for first-degree block, complete block and atrial fibrillation now rest on papers. The wrong DOI for the circle at the AV node was replaced.
- The bypass tract no longer “meets” the usual wave as the reason for a wide QRS complex. The source gives the length of the complex and not that reason.
- Discs without wear are no longer called healthy discs. Patient 40 has no disc wear and still has a Modic type 2 change.
- 6JXT is called the working part of normal EGFR. The page does not call it the switch part any more.

## Comparisons and models

- **Beside healthy adults.** The volumes of the Duke heart stand beside [tables 5 and 10 of Kawel-Boehm and colleagues](https://doi.org/10.1186/s12968-020-00683-3), CC BY 4.0. Those are MRI values that count the papillary muscles as space, and the bars reach two standard deviations to each side. The Duke heart was measured by CT, and the sex of the patient is unknown. The bars give an idea of the range and no diagnosis.
- **Backs without pain.** Four findings at the ages of 20 and 80 from the abstract of [Brinjikji and colleagues](https://doi.org/10.3174/ajnr.A4173). The ages in between were not checked and are not drawn.
- **How far each joint bends.** The bars are averages with one standard deviation from [Breen and colleagues](https://doi.org/10.3389/fbioe.2021.745837), CC BY, and [Anderst and colleagues](https://doi.org/10.1002/jsp2.70069). The two studies measured different people in different ways, so their numbers should not be subtracted from each other. The model turns the bones of SPIDER patient 40 by the chosen averages. The turning point in the middle of the disc, the even share over the movement and the half turn of each disc are choices for the drawing. The source of the bones was scanned lying down.
- **Where each tone is heard.** The place comes from the function of [Greenwood](https://doi.org/10.1121/1.399052), `F = 165.4 × (10^(2.1x) − 0.88)`, with `x` from the tip to the base, set on the mean length of 34.6 mm from [Li and colleagues](https://doi.org/10.1038/s41598-021-83225-w), CC BY. The computed places give back the bands that paper prints. The spiral is a drawing with [2.58 turns](https://doi.org/10.1111/joa.70175).
- **Most active in these recordings.** The moment is read from the average curve of each group and counted in percent of a whole stride.

- **The course of a bend.** Breen and colleagues guided 127 adults through a bend of 60° and measured four joints. Table1.XLSX of their supplement holds how much of the turn so far each joint has made. The four averages add up to 100.6% to 101.4%, and the paper does not say why. The page scales them to 100%. The scaled share at the end times the whole turn gives 9.4°, 10.7°, 10.4° and 5.7°, and the paper reports 9.5°, 10.6°, 10.4° and 5.7°. [read-bend-course.py](../pipeline/read-bend-course.py) also read the same curves from twelve charts of the supplement. They differ from the table by 0.9 points at most. The first 5% are left out because the averages jump there. The paper reports that L5/S1 turns the other way at the start. The model multiplies the average share by the part of the way, which is an approximation. The 95% confidence intervals are not shown, because the bands in the charts are wider than the intervals in the table. The supplement also compares 8 patients with 8 people without pain. These groups are small and not shown.

## Waiting for an expert or a better source

- Lipid droplets, actin and other parts of the cell without a sentence. The atlas shows their names only.
- A range for the volume of the whole bony labyrinth in healthy people. The 20 ears on the page are the only numbers shown.
- How often fissures of the lung are incomplete. Reports differ widely. The page quotes one study of 70 lungs and gives its size.
- The words for the five grades of disc wear follow a review. The radiologist of SPIDER may have drawn the line between two grades elsewhere.
- OpenStax states CC BY-NC-SA 4.0 for the pages used here. The atlas cites facts and copies no text or picture.

## Not found yet

The atlas looked for open recordings of the following and shows a note where they would stand: an eye moving with its muscles, human rods and cones, single vertebrae moving in one person, the inner ear moving, ultrasound clips of the heart with an open license, cells of a human disc, human hair cells and a human heart muscle cell. The walking data set of Fukuchi and colleagues has no license statement and was left out. CADS, a large collection of automatic CT labels, was left out because its labels are automatic and its license asks for share-alike.

## Reviews

An expert signs a view, not the whole atlas. The entry holds the name, the qualification, what was checked and the date in [reviews.json](../data/catalog/reviews.json). It also holds a fingerprint of the text at that time. When the text changes later, the review no longer counts and the page says so.

```sh
node pipeline/add-review.mjs
```

This lists every view and its state. Reviewers can use the [review form](https://github.com/bokhodir3263-droid/Human_Atlas/issues/new?template=expert-review.yml). Add an entry only with the consent of the person named.

## Links, lessons and other websites

The [guide for lessons](../plugins/human-atlas/guides/lesson.md) shows how an agent builds one.

- Every setting of a view is in its address, for example `#/explore/spine/cut/compare?a=237&b=95`.
- `?embed=1` before the `#` shows one view without menus, with its source, license and a link back.
- A lesson lives whole in its link, `#/present/lesson/…`. Nothing is stored on a server.

## Rebuild

```sh
python3 pipeline/fetch-organ-pages.py
node pipeline/unpack-eye.mjs
pipeline/.cache/sio/env/bin/python pipeline/build-organ-pages.py
node pipeline/pack-organ-pages.mjs
node tests/check-organ-pages.mjs
```

The first command reads only the needed parts of the large archives and checks them against the checksums in each archive.
