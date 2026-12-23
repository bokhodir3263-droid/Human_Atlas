# One page per organ

The [organ pages](../app/js/explore-data.mjs) gather what the atlas holds about the heart, lungs, spine, inner ear and muscle. Every page has the same five parts: Look, Cut, Move, Zoom in and Practise. A view that already existed elsewhere opens inside the page. The files are built by [build-organ-pages.py](../pipeline/build-organ-pages.py) and [pack-organ-pages.mjs](../pipeline/pack-organ-pages.mjs) and listed with their checksums in [organ-pages.json](../data/catalog/organ-pages.json).

No anatomist, radiologist or cardiologist has checked these pages. [How a review works](#reviews) is described below.

## New recordings

| Page | Source and license | What the atlas took | What it changed |
|---|---|---|---|
| Spine | [SPIDER](https://doi.org/10.5281/zenodo.8009680), van der Graaf and colleagues, CC BY 4.0. [Paper](https://doi.org/10.1038/s41597-024-03090-w) | T1 and T2 MRI, masks and gradings of 12 of 218 patients | Cropped around the spine. Gray values stored as 8 bits between percentiles 1 and 99.6. Where the T1 grid differs it is read at the T2 positions |
| Inner ear | [Wimmer and colleagues](https://doi.org/10.5281/zenodo.3355272), CC BY 4.0. [Paper](https://doi.org/10.1016/j.dib.2019.104782) | CT and micro-CT of ear F07, surfaces and landmarks of 20 ears | All ears turned into the cochlear coordinates of the authors. Volumes computed from the CT surfaces |
| Muscle fibre | [Caffrey and colleagues](https://doi.org/10.5281/zenodo.5873883), CC BY 4.0 | One block each from samples GT073 and GT109 with the outlines of mitochondria and Z-discs | Cropped to one size and averaged to 0.06 µm |
| Cancer cell | [OpenOrganelle jrc_hela-2](https://doi.org/10.25378/janelia.13114211), Janelia, CC BY 4.0 | Eight kinds of parts at a reduced scale and one section | Surfaces of the automatic outlines, section inverted |
| Heart rhythms | [PTB-XL 1.0.3](https://doi.org/10.13026/kfzx-aw45), Wagner and colleagues, CC BY 4.0. [Paper](https://doi.org/10.1038/s41597-020-0495-6) | Ten recordings at 100 samples a second with their reports | Signal unchanged. The atlas finds the beats itself |
| Muscle signals | [Santuz and colleagues](https://doi.org/10.5281/zenodo.6655815), CC BY 4.0. [Paper](https://doi.org/10.1371/journal.pone.0269417) | 520 trials of 215 people, 13 leg muscles | Filtered with the steps of the authors, scaled to the highest value of each trial, averaged for each person and then for each group |
| Drug on its target | [6JXT](https://www.rcsb.org/structure/6JXT), CC0. [Paper](https://doi.org/10.1021/acs.jmedchem.0c00891) | The whole entry | None |

The other views use recordings the atlas already had.

## What to keep in mind

- **Spine.** The masks were made by a computer model and corrected by hand. One radiologist with 26 years of experience graded the discs. The 12 patients were picked to show a range of grades, so they say nothing about how common a finding is. Discs are counted from below, as in the source. A name such as L4 is the usual one for that place, and some people have another number of lumbar vertebrae. The slices are thick from side to side, so cuts from other directions look coarse.
- **Inner ear.** The collection has 23 specimens. F12, T03 and T08 were published without a surface and are missing here. The shape is the hollow in the bone. It does not show the membranes and hair cells inside.
- **Muscle fibre.** Two samples cannot describe an age or a group. The picture of GT109 is wider than its outlines. The atlas found the place where the outlines fit best, which is an estimate. The microscope gives no direction in the body.
- **Cancer cell.** HeLa cells come from a cervical cancer. On the lung page the cell stands for a human cancer cell and not for a lung cell, and the page says so.
- **Muscle signals.** Each recording is scaled to its own highest value. The curves show when a muscle is active. They cannot compare the strength of two people or two muscles.
- **6JXT.** The structure comes from insect cells and carries changes at residues 865 to 867. It shows wild-type EGFR with osimertinib bound to cysteine 797.

## Tilt the probe

The view cuts the labels of the [Duke heart](cardiac-sections.md) at any angle. It teaches how a flat cut relates to the heart. It is no ultrasound image, and the gray CT was not released. The three standard views are computed from the middles of the chambers:

- Four chambers: the plane that holds the long axis of the left ventricle and points to the right ventricle
- Two chambers: the first plane after a quarter turn around that axis
- Short axis: the plane square to that axis, half way along the ventricle

[Nagre 2019](https://doi.org/10.4103/aca.ACA_88_18) describes the same views for ultrasound. A probe on a living chest is limited by ribs and lungs, and this model is not.

## Heart rhythms

The ECG lines are measured. The heart beside them is a drawing. It flashes the ventricles at each beat found in the recording, and every other moment is drawn. The steps and their sources:

| Statement | Source |
|---|---|
| The usual path from sinus node to Purkinje fibres and the delay in the AV node | [Park and Fishman 2017](https://doi.org/10.3390/jcdd4020007) |
| Order of activation in left bundle branch block | [Breithardt and Breithardt 2012](https://doi.org/10.1007/s12265-011-9344-5) |
| ECG signs of right bundle branch block | [Ikeda 2021](https://doi.org/10.2174/1573403X16666200708111553) |
| Circuit of typical flutter and its rate | [Abdala-Lizarraga et al. 2024](https://doi.org/10.31083/j.rcm2501011) |
| Slow and fast path at the AV node | [Nagashima et al. 2024](https://doi.org/10.1002/joa3.13112) |
| Extra connection, short PR interval and delta wave | [Ungaro et al. 2024](https://doi.org/10.3390/jcdd11100324) |
| Shape of a beat that starts in a ventricle | [Corrado et al. 2020](https://doi.org/10.1136/bjsports-2018-100529) |

Steps without a source carry the note “No checked source yet” on the page. The place of the extra connection, of the extra beats and of the pacemaker in complete block is drawn. The recordings do not contain it.

## Waiting for a source or an expert

These short texts are common textbook knowledge, but the atlas has not tied them to a checked source:

- What each heart chamber receives and pumps
- “Supply the energy for contraction” for mitochondria and “Mark the ends of each contracting unit” for Z-discs
- What the cochlea and the semicircular canals sense
- The steps of atrial fibrillation, first-degree block and complete block

## Not found yet

The atlas looked for open recordings of the following and shows a note where they would stand: single vertebrae moving, the inner ear moving, ultrasound clips of the heart with an open license, cells of a human disc, human hair cells and a human heart muscle cell. The walking data set of Fukuchi and colleagues has no license statement and was left out. CADS, a large collection of automatic CT labels, was left out because its labels are automatic and its license asks for share-alike.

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
pipeline/.cache/sio/env/bin/python pipeline/build-organ-pages.py
node pipeline/pack-organ-pages.mjs
node tests/check-organ-pages.mjs
```

The first command reads only the needed parts of the large archives and checks them against the checksums in each archive.
