# Open 3D libraries of human biology

Research report, 2026-12-18. Scope: human only. This file is the research the atlas is built on, kept as written.
Notes added later are marked **[Atlas note]**.

## Best picks, body to DNA

Five open sources together cover the human body from organs down to DNA, all built from real scans, microscopy or experiments. No single library does it all, and the tissue level is the weakest.

| Level | Best pick | Why | License |
|---|---|---|---|
| Whole body | [Open3Dmodel](https://anatomytool.org/node/63904) or [Z-Anatomy](https://github.com/Z-Anatomy/The-blend) (both based on BodyParts3D) | Complete named anatomy; Open3Dmodel is checked by Dutch university anatomists | CC BY-SA |
| Organs | [HuBMAP Human Reference Atlas](https://hubmapconsortium.github.io/ccf/pages/ccf-3d-reference-library.html) | 36 expert-approved organs from Visible Human data, male and female | CC BY 4.0 |
| Tissue to cells | [Human Organ Atlas](https://www.biorxiv.org/content/10.1101/2025.07.31.667856.full.pdf) | Real human organs scanned down to about 1 micron | CC BY 4.0 |
| Cells and organelles | [OpenOrganelle](https://registry.opendata.aws/janelia-cosem/) for research, [Allen Cell Explorer](https://www.allencell.org/tools-and-resources-overview.html) for teaching | Whole human cells with organelles from electron and live microscopy | CC BY 4.0 / non-commercial |
| Proteins and DNA | [RCSB PDB and PDB-101](https://www.wwpdb.org/about/usage-policies), with [AlphaFold DB](https://www.alphafold.ebi.ac.uk/) for unmeasured proteins | Measured structures of DNA, nucleosomes and proteins | CC0 / CC BY 4.0 |

Scope is human only. Other animals can follow later.

## Whole body and organs

For teaching, the HuBMAP Human Reference Atlas organs and BodyParts3D are the most trustworthy open sets. Both come from real human data (Visible Human sections or MRI) and are CC BY 4.0, which allows commercial use with credit. Z-Anatomy and Open3Dmodel are the most complete whole-body teaching models, built on BodyParts3D and checked by anatomists.

| Library | Covers | How it was made | Backed by | License | Formats |
|---|---|---|---|---|---|
| [HuBMAP Human Reference Atlas 3D organs](https://hubmapconsortium.github.io/ccf/pages/ccf-3d-reference-library.html) | 36 organs, 4,499 named structures in HRA v2.0 (Mar 2025), male and female | Built from NLM Visible Human male and female data by a medical illustrator, approved by organ experts; brain from the Allen Human Reference Atlas | NIH Common Fund, HuBMAP consortium; published in Nature Methods 2025 | CC BY 4.0 | GLB, FBX, CSV mappings |
| [BodyParts3D](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html) | Whole adult male body, about 382 part models, linked to anatomical terms | Segmented from MRI of one 22-year-old male volunteer, then hand-corrected | Database Center for Life Science (DBCLS), Japan | CC BY 4.0 (older releases CC BY-SA 2.1 Japan) | OBJ |
| [Open3Dmodel (anatomytool.org)](https://anatomytool.org/node/63904) | Skeleton, trunk and limb muscles, limbs, male pelvis finished by July 2025; rest in progress | Z-Anatomy base remodelled (about 70% of shapes), each structure reviewed by 1 to 3 anatomists against atlases and dissections | Leiden UMC, UMC Utrecht, Maastricht, KU Leuven; Dutch Anatomical Society | CC BY-SA; viewer GPL3 | Source files, web viewer |
| [Z-Anatomy](https://github.com/Z-Anatomy/The-blend) | Whole male body by system, with Terminologia Anatomica names and definitions | Derived from BodyParts3D plus university models (Dundee, Washington) | Open-source community project | CC BY-SA 4.0, but a few added parts are non-commercial (inner ear, kidney) | Blender template |
| [SPL atlases via Open Anatomy Project](https://openanatomy.org/) | Brain, head and neck, liver, inner ear, knee, abdomen, thorax | Segmented from real MRI and CT scans with label maps | Surgical Planning Lab, Brigham and Women's Hospital (Harvard); NIH-funded | 3D Slicer License section B (free, not a Creative Commons license) | Label maps and 3D models (zip), web browser |
| [TotalSegmentator dataset](https://zenodo.org/records/10047292) | 117 structures (organs, bones, muscles, vessels) on 1,228 real CT scans | Expert-checked segmentation of patient CT | University Hospital Basel; Radiology: AI paper | CC BY 4.0 | NIfTI images and masks (meshes must be made yourself) |
| [Visible Human Project](https://www.nlm.nih.gov/research/visible/getting_data.html) | Full male and female bodies as raw cryosection photos, CT and MRI | Real cadaver slices (0.33 mm color sections) | U.S. National Library of Medicine | Free under NLM Terms and Conditions, no registration since 2019 | PNG slices (no ready 3D meshes) |
| [Visible Heart Lab / NIH 3D heart library](https://3d.nih.gov/collections/heart-library) | Human hearts, including real specimens | Visible Heart Lab scans of preserved human hearts; NIH 3D set made from patient MRI | University of Minnesota; NIH 3D (NIAID) | Not stated on the pages read | STL and others |
| [University of Dundee CAHID on Sketchfab](https://sketchfab.com/anatomy_dundee) | 343 models, many regions | Medical artists' reconstructions; method varies per model | University of Dundee | Varies per model, often CC BY-NC-SA | Sketchfab download where enabled |

The Visible Human and TotalSegmentator sets are raw scans with labels, so they suit research more than quick classroom use. Check each Dundee model's own license before reuse.

**[Atlas note]** The files this atlas uses come from the public GitHub repository `hubmapconsortium/ccf-releases`, folder `v2.0`. The files there are dated December 2023 and the repository's last commit is June 2024, which does not match the "Mar 2025" date above. The date in the table was taken from the HRA announcement page; which is right for the 3D objects is an open point, listed in [further-research.md](further-research.md).

## Tissues, cells and organelles

Below organ level the open material is real microscopy, not ready-made classroom meshes. The Human Organ Atlas (organs scanned down to about 1 micron) and Janelia's OpenOrganelle (whole human cells at 4 nm) are the strongest, both CC BY 4.0. The Allen Institute's cell tools are the best for teaching, but its data is non-commercial only.

| Library | Covers | How it was made | Backed by | License | Formats |
|---|---|---|---|---|---|
| [Human Organ Atlas](https://www.biorxiv.org/content/10.1101/2025.07.31.667856.full.pdf) | 9 whole organs (brain, heart, lung, kidney, liver, spleen, colon, prostate, testis) from 23 donors; zoom regions show single cells | Hierarchical phase-contrast X-ray tomography (HiP-CT): about 20 microns whole organ, 0.65 to 6 microns zoomed | UCL, ESRF synchrotron, Chan Zuckerberg Initiative | CC BY 4.0 (cite each dataset's DOI) | JPEG2000 volumes, web viewer (neuroglancer), Python tools |
| [BigBrain](https://www.mcgill.ca/ludmercentre/open-science/platforms-computational-resources/bigbrain-project) | One whole human brain at 20 microns, close to single-neuron size, plus cortical layer maps | 7,404 stained histology sections from a 65-year-old donor, rebuilt in 3D | Forschungszentrum Julich, McGill (Montreal Neurological Institute), EBRAINS | [CC BY-NC-SA 4.0](https://forum.bigbrainproject.org/t/bigbrain-license/) (no commercial use) | Volumes and surface meshes |
| [OpenOrganelle (COSEM)](https://registry.opendata.aws/janelia-cosem/) | Whole cells with up to 35 organelle classes (ER, mitochondria, microtubules, ribosomes and more); human HeLa, Jurkat T cells and others | Focused ion beam electron microscopy (FIB-SEM) at 4 nm, segmented with checked machine learning; Nature 2021 | HHMI Janelia Research Campus | CC BY 4.0 | Zarr / N5 volumes and meshes, web viewer |
| [Allen Cell Explorer](https://www.allencell.org/tools-and-resources-overview.html) | Human stem cells (hiPSC) with tagged organelles; Integrated Mitotic Stem Cell shows cell division in 3D; Visual Guide to Human Cells | Live 3D fluorescence microscopy of gene-edited cells, plus modelling | Allen Institute for Cell Science | [Allen Institute Terms of Use](https://alleninstitute.org/terms-of-use/): free for research and teaching, no commercial use without permission | Web viewers, OME-TIFF and segmentations on AWS |
| [Human Protein Atlas, subcellular section](https://www.proteinatlas.org/cell) | Where about 13,000 human proteins sit inside the cell, across organelles | Confocal immunofluorescence images of human cell lines | KTH and Uppsala University, Sweden | [CC BY 4.0](https://www.proteinatlas.org/about/licence), commercial use allowed with citation (some outside data is non-commercial) | Images (mostly 2D, not 3D models) |
| [Cell Image Library](https://fibroblast.crbs.ucsd.edu/pages/license) | Curated microscopy of many human cell types, including 3D electron tomograms | Peer-contributed real microscopy | UC San Diego (NCMIR), NIH-funded | Per image: public domain, CC BY, CC BY-NC-SA or copyright | Image stacks |
| [EMPIAR](https://www.ebi.ac.uk/empiar/about) | Raw 3D electron microscopy of cells and tissues, including human samples | Volume EM and cryo-electron tomography from published studies | EMBL-EBI | [CC0](https://www.ebi.ac.uk/pdbe/about/public-data-access-statement) | Raw image archives (very large) |

For a lesson, the Allen viewers and the Human Organ Atlas web viewer work in a browser with no download. OpenOrganelle and EMPIAR are research-scale data.

## Molecules, proteins, DNA and chromosomes

At molecule level the Protein Data Bank is the gold standard: every structure is measured by experiment and peer reviewed, and the data is CC0 (no restrictions at all). AlphaFold fills in the human proteins nobody has measured, but its models are predictions and should be taught as such. Whole chromosomes in 3D exist only as research data (4DN), not as ready models.

| Library | Covers | How it was made | Backed by | License | Formats |
|---|---|---|---|---|---|
| [RCSB PDB and PDB-101](https://www.wwpdb.org/about/usage-policies) | Over 200,000 experimental structures: DNA double helix, nucleosome (DNA wrapped on histones), ribosome, hemoglobin, antibodies, ion channels | X-ray crystallography, cryo-EM, NMR; checked and published | Worldwide PDB (US, Europe, Japan) | Data [CC0](https://www.wwpdb.org/about/usage-policies); PDB-101 teaching pages and Molecule of the Month images [CC BY 4.0](https://rcsb.org/pages/policies) (Molecule of the Month text is copyrighted) | PDB, mmCIF; view in the browser with Mol* |
| [EMDB (with PDBe)](https://www.ebi.ac.uk/pdbe/about/public-data-access-statement) | 3D cryo-EM density maps of large complexes and some whole organelles | Cryo-electron microscopy and tomography | EMBL-EBI | CC0 | Map files, web viewer |
| [AlphaFold Protein Structure Database](https://www.alphafold.ebi.ac.uk/) | Predicted structure for almost every human protein (over 200 million entries across all species) | AI prediction from sequence; each model has a per-residue confidence score | Google DeepMind and EMBL-EBI | CC BY 4.0 (the Kinome set is CC BY-NC 4.0) | PDB, mmCIF |
| [NIH 3D, biomacromolecules](https://3d.nih.gov/entries/3DPX-003684) | Ready-to-print and view meshes of molecules, for example a two-part nucleosome made from PDB 1AOI | Meshes generated from PDB entries | NIH (NIAID) | Per model; the nucleosome example is public domain (CC0) | STL, OBJ, GLB, WebXR viewer |
| [4D Nucleome Data Portal](https://pmc.ncbi.nlm.nih.gov/articles/PMC9061818) | How chromosomes fold inside the nucleus: Hi-C contact maps, chromatin tracing (for example 8 Mb of human chromosome 19), electron tomography of chromatin | Genomics and imaging experiments from the consortium | NIH Common Fund, 4DN consortium | Free to download, analyze and publish ([AWS registry](https://registry.opendata.aws/4dnucleome/)); portal downloads need a free account, a few raw HeLa files need a dbGaP request | Processed tables, images (no ready 3D meshes) |
| [cellPACK and Mesoscope](https://ccsb.scripps.edu/cellpack/) | Tools that pack real PDB molecules into crowded scenes (HIV in blood plasma, a whole Mycoplasma cell) | Built from experimental structures; the overall arrangement is a model | Scripps Research (Goodsell, Olson labs) | Not stated on the page read | Software and scene files |

Good starting entries for a DNA lesson: the classic B-DNA helix (PDB 1BNA), the nucleosome (PDB 1AOI or 1KX5), and the ribosome. All open in the free Mol* viewer on rcsb.org with no download.

## Licenses at a glance

Most of the strongest sources allow any use, including paid courses or apps, as long as you credit them. The non-commercial ones are fine for school lessons and research.

| What you may do | Libraries |
|---|---|
| Anything, no credit required (CC0 or public domain) | RCSB PDB data, EMDB, EMPIAR, some NIH 3D models |
| Anything, with credit (CC BY 4.0) | HuBMAP Human Reference Atlas organs, BodyParts3D, TotalSegmentator, Human Organ Atlas, OpenOrganelle, AlphaFold DB (except Kinome), Human Protein Atlas, PDB-101 materials |
| Anything, with credit, and changed versions must keep the same license (CC BY-SA) | Z-Anatomy, Open3Dmodel |
| Teaching and research only, no commercial use | BigBrain (CC BY-NC-SA 4.0), Allen Cell Explorer data (Allen Terms of Use), several Dundee Sketchfab models, Z-Anatomy's inner ear and kidney parts |
| Own terms, free | SPL atlases (3D Slicer License section B), Visible Human Project (NLM Terms and Conditions), 4DN portal (free account) |
| Varies item by item | Cell Image Library, NIH 3D, Sketchfab collections |

## Gaps and what could not be verified

No single open library goes from the whole body down to DNA. The missing middle is tissue: there is no open, expert-checked set of ready 3D tissue models (for example a kidney nephron or a lung alveolus as clean meshes). That level exists only as raw scans (Human Organ Atlas, BigBrain, HuBMAP tissue data) that need processing.

- **One body, one sex.** BodyParts3D, Z-Anatomy and Open3Dmodel all come from one young adult male. HuBMAP is the main open source with matched female organs.
- **Predictions are not measurements.** AlphaFold models are AI predictions with confidence scores; PDB entries are measured. Label them differently in lessons.
- **Illustrated scenes.** cellPACK and the Allen Visual Guide combine real data with modelling, so the overall layout of a cell is partly an artist's or modeller's choice.
- **Human Cell Atlas** is a major human cell reference, but it is mostly single-cell gene activity data, not 3D shapes, so it was left out of the tables.
- **Not verified:** the license of the Visible Heart Lab and NIH 3D heart models, the cellPACK license, and the license of each Dundee Sketchfab model. The SPL atlas license is a software-style license, so commercial use was not judged. OpenOrganelle's CC BY 4.0 comes from its AWS listing, not from the Janelia page.
- **Maintenance:** HuBMAP (v2.0, March 2025), Open3Dmodel (active in 2025), Human Organ Atlas (2025 paper) and the molecule databases are active. The Open Anatomy Project describes its browser as a prototype seeking funding, and no recent Z-Anatomy release date was found.

## Sources

Pages opened for this report on December 18, 2026:

- [HuBMAP CCF 3D Reference Object Library](https://hubmapconsortium.github.io/ccf/pages/ccf-3d-reference-library.html) and [HRA v2.0 announcement](https://hubmapconsortium.org/?p=9129)
- [NIH 3D, Human Reference Atlas collection](https://3d.nih.gov/collections/40)
- [BodyParts3D license, DBCLS](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html)
- [Open3Dmodel project, anatomytool.org](https://anatomytool.org/node/63904)
- [Z-Anatomy repository](https://github.com/Z-Anatomy/The-blend)
- [Open Anatomy Project](https://openanatomy.org/) and [SPL Head and Neck Atlas](https://openanatomy.org/atlas-pages/atlas-spl-head-and-neck.html)
- [TotalSegmentator dataset on Zenodo](https://zenodo.org/records/10047292)
- [Visible Human Project, getting the data](https://www.nlm.nih.gov/research/visible/getting_data.html)
- [NIH 3D heart library](https://3d.nih.gov/collections/heart-library)
- [University of Dundee anatomy on Sketchfab](https://sketchfab.com/anatomy_dundee)
- [Human Organ Atlas preprint, 2025](https://www.biorxiv.org/content/10.1101/2025.07.31.667856.full.pdf) and [UCL launch news](https://www.ucl.ac.uk/mechanical-engineering/news/2023/sep/human-organ-atlas-hub-hoahub-study-human-organs-unprecedented-detail-launched-today)
- [BigBrain project, McGill](https://www.mcgill.ca/ludmercentre/open-science/platforms-computational-resources/bigbrain-project) and [BigBrain license](https://forum.bigbrainproject.org/t/bigbrain-license/)
- [OpenOrganelle paper, Nature 2021](https://www.nature.com/articles/s41586-021-03977-3), [Janelia page](https://www.janelia.org/node/67750) and [AWS listing](https://registry.opendata.aws/janelia-cosem/)
- [Allen Cell tools](https://www.allencell.org/tools-and-resources-overview.html), [Visual Guide news](https://alleninstitute.org/news/picture-a-cell-new-3d-visual-guide-can-help), [Allen Terms of Use](https://alleninstitute.org/terms-of-use/) and [Allen Cell on AWS](https://registry.opendata.aws/allen-cell-imaging-collections)
- [Human Protein Atlas subcellular section](https://www.proteinatlas.org/cell) and [license](https://www.proteinatlas.org/about/licence)
- [Cell Image Library license](https://fibroblast.crbs.ucsd.edu/pages/license)
- [PDBe, EMDB and EMPIAR data statement](https://www.ebi.ac.uk/pdbe/about/public-data-access-statement)
- [wwPDB usage policy](https://www.wwpdb.org/about/usage-policies) and [RCSB PDB policies](https://rcsb.org/pages/policies)
- [AlphaFold Protein Structure Database](https://www.alphafold.ebi.ac.uk/)
- [NIH 3D nucleosome model](https://3d.nih.gov/entries/3DPX-003684)
- [4DN Data Portal paper](https://pmc.ncbi.nlm.nih.gov/articles/PMC9061818) and [4DN on AWS](https://registry.opendata.aws/4dnucleome/)
- [cellPACK, Scripps](https://ccsb.scripps.edu/cellpack/)
