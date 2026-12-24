# Attribution

Everything bundled in `data/`, `app/vendor/` and `plugins/human-atlas/vendor/` comes from the sources below and keeps its original license. [REUSE.toml](REUSE.toml) names the license of every single file. The project's own code is under the [Apache 2.0 license](LICENSE) and its own documents are under CC BY 4.0. Changes made to each file are listed in `data/PROVENANCE.md`.

## Data

### HuBMAP Human Reference Atlas (HRA), release v2.6

- 3D reference organs (whole-body "united" models, male and female) and 2D functional tissue unit illustrations, with their tables and each object's own credit record.
- Source: the release list in https://github.com/hubmapconsortium/hra-kg (commit `7950003fff8a837f252551eb777055cfd8186e6d`, folder `digital-objects/`), with large files from the HRA open-data storage that the same repository points to. Every file was checked against the checksum in the release.
- License: Creative Commons Attribution 4.0 International (CC BY 4.0), as stated in each object's record.
- Made from Visible Human Project data of the U.S. National Library of Medicine; the brain is the Allen Human Reference Atlas brain, as stated in the source records.
- Changes: split by organ system, vertices welded, Draco-compressed, unused vertex attributes removed. No simplification. SVG files unchanged.

<!-- generated:hra-credits -->
Whole-body models:

- Browne, Kristen, and Heidi Schlehlein. 2026. *3D Reference Organ Set for Male, v1.10*. https://doi.org/10.48539/HBM833.WZWN.425. Accessed on June 15, 2026.
- Browne, Kristen, and Heidi Schlehlein. 2026. *3D Reference Organ Set for Female, v1.10*. https://doi.org/10.48539/HBM637.DWBM.744. Accessed on June 15, 2026.

Part table (3D), v1.11: Quardokus, Ellen M., Heidi Schlehlein, Bruce W. Herr II, and Katy Börner. 2026. "Anatomical Structures, Cell Types and Biomarkers (ASCT+B) Tables to 3D Reference Object Library Crosswalk, v1.11." https://doi.org/10.48539/HBM427.RJPJ.835. Accessed December 15, 2026.

Tissue table (2D), v1.7: Bidanta, Supriya, and Ellen M. Quardokus. 2026. "Anatomical Structures, Cell Types and Biomarkers (ASCT+B) Tables to 2D Functional Tissue Unit (FTU) Reference Object Library Crosswalk, v1.7." https://doi.org/10.48539/HBM688.GSPL.632. Accessed December 15, 2026.

Single organs (creators and citation as given by HuBMAP):

| Object | Creators | Citation |
|---|---|---|
| 3D reference organ for subcutaneous adipose tissue, Female, v1.0 | Heidi Schlehlein | Heidi Schlehlein. 2025. *3D reference organ for subcutaneous adipose tissue, Female v1.0.* [https://doi.org/10.48539/HBM747.MSDM.942](https://doi.org/10.48539/HBM747.MSDM.942). Accessed on December 15, 2025. |
| 3D reference organ for subcutaneous adipose tissue, Male, v1.0 | Heidi Schlehlein | Heidi Schlehlein. 2025. *3D reference organ for subcutaneous adipose tissue, Male v1.0.* [https://doi.org/10.48539/HBM344.KNDS.959](https://doi.org/10.48539/HBM344.KNDS.959). Accessed on December 15, 2025. |
| 3D Reference Organ for Blood Vasculature, Female, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Blood Vasculature, Female v1.3." https://doi.org/10.48539/HBM322.KKFC.394. Accessed June 15, 2024. |
| 3D Reference Organ for Blood Vasculature, Male, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Blood Vasculature, Male v1.3." https://doi.org/10.48539/HBM473.XTPP.725. Accessed June 15, 2024. |
| 3D Reference Organ for Brain, Female, v1.4 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Brain, Female v1.4." https://doi.org/10.48539/HBM674.NTLM.353. Accessed June 15, 2024. |
| 3D Reference Organ for Brain, Male, v1.4 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Brain, Male v1.4." https://doi.org/10.48539/HBM538.NKCT.649. Accessed June 15, 2024. |
| 3D reference organ for epiploic appendage of transverse colon, Female, v1.0 | Heidi Schlehlein | Heidi Schlehlein. 2026. *3D reference organ for epiploic appendage of transverse colon, Female v1.0.* [https://doi.org/10.48539/HBM926.ZRGW.252](https://doi.org/10.48539/HBM926.ZRGW.252). Accessed on June 15, 2026. |
| 3D reference organ for epiploic appendage of transverse colon, Male, v1.0 | Heidi Schlehlein | Heidi Schlehlein. 2026. *3D reference organ for epiploic appendage of transverse colon, Male v1.0.* [https://doi.org/10.48539/HBM829.BSRC.927](https://doi.org/10.48539/HBM829.BSRC.927). Accessed on June 15, 2026. |
| 3D Reference Organ for Eye, Female, Left, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Eye, Female, Left v1.3." https://doi.org/10.48539/HBM525.TRWD.376. Accessed June 15, 2024. |
| 3D Reference Organ for Eye, Female, Right, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Eye, Female, Right v1.3." https://doi.org/10.48539/HBM632.KTDP.379. Accessed June 15, 2024. |
| 3D Reference Organ for Eye, Male, Left, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Eye, Male, Left v1.3." https://doi.org/10.48539/HBM769.RWTZ.963. Accessed June 15, 2024. |
| 3D Reference Organ for Eye, Male, Right, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Eye, Male, Right v1.3." https://doi.org/10.48539/HBM272.VPJG.573. Accessed June 15, 2024. |
| 3D Reference Organ for Fallopian Tube, Female, Left, v1.2 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Fallopian Tube, Female, Left v1.2." https://doi.org/10.48539/HBM529.KBQT.896. Accessed June 15, 2024. |
| 3D Reference Organ for Fallopian Tube, Female, Right, v1.2 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Fallopian Tube, Female, Right v1.2." https://doi.org/10.48539/HBM952.XJJV.857. Accessed June 15, 2024. |
| 3D Reference Organ for Heart, Female, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Heart, Female v1.3." https://doi.org/10.48539/HBM449.SHRV.225. Accessed on June 15, 2024. |
| 3D Reference Organ for Heart, Male, v1.3 | Kristen Browne | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Heart, Male v1.3." https://doi.org/10.48539/HBM564.WKNG.249. Accessed on June 15, 2024. |
| 3D reference organ for intervertebral discs, Female, v1.0 | Heidi Schlehlein | Heidi Schlehlein. 2025. *3D reference organ for intervertebral discs, Female v1.0.* [https://doi.org/10.48539/HBM824.BNBP.227](https://doi.org/10.48539/HBM824.BNBP.227). Accessed on December 15, 2025. |
| 3D reference organ for intervertebral discs, Male, v1.0 | Kristen Browne; Heidi Schlehlein | Kristen Browne, Heidi Schlehlein. 2025. *3D reference organ for intervertebral discs, Male v1.0.* [https://doi.org/10.48539/HBM747.XJJX.236](https://doi.org/10.48539/HBM747.XJJX.236). Accessed on December 15, 2025. |
| 3D Reference Organ for Kidney, Female, Left, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Kidney, Female, Left v1.3." https://doi.org/10.48539/HBM449.JPXL.964. Accessed on June 15, 2024. |
| 3D Reference Organ for Kidney, Female, Right, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Kidney, Female, Right v1.3." https://doi.org/10.48539/HBM968.HSNL.854. Accessed on June 15, 2024. |
| 3D Reference Organ for Kidney, Male, Left, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Kidney, Male, Left v1.3." https://doi.org/10.48539/HBM759.JKKF.434. Accessed on June 15, 2024. |
| 3D Reference Organ for Kidney, Male, Right, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Kidney, Male, Right v1.3." https://doi.org/10.48539/HBM364.QTSC.334. Accessed on June 15, 2024. |
| 3D Reference Organ for Knee, Female, Left, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Knee, Female, Left v1.3." https://doi.org/10.48539/HBM892.RGKB.238. Accessed on December 15, 2024. |
| 3D Reference Organ for Knee, Female, Right, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Knee, Female, Right v1.3." https://doi.org/10.48539/HBM542.WHJW.673. Accessed on December 15, 2024. |
| 3D Reference Organ for Knee, Male, Left, v1.2 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Knee, Male, Left v1.2." https://doi.org/10.48539/HBM839.JJQF.873. Accessed on June 15, 2024. |
| 3D Reference Organ for Knee, Male, Right, v1.2 | Kristen Browne; Heidi Schlehlein | Browne, Kristen. 2024. "3D Reference Organ for Knee, Male, Right v1.2." https://doi.org/10.48539/HBM984.JRHT.838. Accessed on June 15, 2024. |
| 3D Reference Organ for Large Intestine, Female, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Large Intestine, Female v1.3." https://doi.org/10.48539/HBM682.RSXX.965. Accessed on June 15, 2024. |
| 3D Reference Organ for Large Intestine, Male, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Large Intestine, Male v1.3." https://doi.org/10.48539/HBM487.ZKSN.693. Accessed on June 15, 2024. |
| 3D Reference Organ for Larynx, Female, v1.1 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Larynx, Female v1.1." https://doi.org/10.48539/HBM525.FJHR.643. Accessed on June 15, 2024. |
| 3D Reference Organ for Larynx, Male, v1.1 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Larynx, Male v1.1." https://doi.org/10.48539/HBM362.HNZB.247. Accessed on June 15, 2024. |
| 3D Reference Organ for Liver, Female, v1.2 | Kristen Browne; Heidi Schlehlein | Browne, Kristen. 2024. "3D Reference Organ for Liver, Female v1.2." https://doi.org/10.48539/HBM599.GZLD.639. Accessed on June 15, 2024. |
| 3D Reference Organ for Liver, Male, v1.2 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Liver, Male v1.2." https://doi.org/10.48539/HBM896.WMSL.867. Accessed on June 15, 2024. |
| 3D Reference Organ for Lung, Female, v1.4 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Lung, Female v1.4." https://doi.org/10.48539/HBM994.HXJP.575. Accessed on June 15, 2024. |
| 3D Reference Organ for Lung, Male, v1.4 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Lung, Male v1.4." https://doi.org/10.48539/HBM532.KLZD.394. Accessed on June 15, 2024. |
| 3D Reference Organ for Lymph Node, Female, v1.4 | Li Yao; Kristen Browne; Heidi Schlehlein | Yao, Li, Kristen Browne, and Heidi Schlehlein. 2024. "3D Reference Organ for Lymph Node, Female v1.4." https://doi.org/10.48539/HBM425.PTPB.732. Accessed on December 15, 2024. |
| 3D Reference Organ for Lymph Node, Male, v1.4 | Li Yao; Kristen Browne | Yao, Li, Kristen Browne, and Heidi Schlehlein. 2024. "3D Reference Organ for Lymph Node, Male v1.4." https://doi.org/10.48539/HBM532.TNXR.875. Accessed on December 15, 2024. |
| 3D Reference Organ for Main Bronchus, Female, v1.1 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Main Bronchus, Female v1.1." https://doi.org/10.48539/HBM266.CXBT.375. Accessed on June 15, 2024. |
| 3D Reference Organ for Main Bronchus, Male, v1.1 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Main Bronchus, Male v1.1." https://doi.org/10.48539/HBM373.XHXV.928. Accessed on June 15, 2024. |
| 3D Reference organ for Breast (mammary gland), Female left, v1.1 | Heidi Schlehlein | Schlehlein, Heidi. 2024. "3D Reference Organ for Breast (mammary gland), Female left, v1.1." https://doi.org/10.48539/HBM533.BNJL.834. Accessed on June 15, 2024. |
| 3D Reference organ for Breast (mammary gland), Female right, v1.1 | Heidi Schlehlein | Schlehlein, Heidi. 2024. "3D Reference Organ for Breast (mammary gland), Female left, v1.1." https://doi.org/10.48539/HBM235.CHRK.259. Accessed on June 15, 2024. |
| 3D Reference Organ for Manubrium, Female, v1.0 | Heidi Schlehlein | Schlehlein, Heidi. 2024. "3D Reference Organ for manubrium, Female v1.0." https://doi.org/10.48539/HBM668.VJNV.946. Accessed on December 15, 2024. |
| 3D Reference Organ for Mouth, Female, v1.0 | Heidi Schlehlein | Schlehlein, Heidi. 2024. "3D Reference Organ for mouth, Female v1.0." https://doi.org/10.48539/HBM856.VZWZ.422. Accessed on June 15, 2025. |
| 3D Reference Organ for Mouth, Male, v1.0 | Heidi Schlehlein | Schlehlein, Heidi. 2024. "3D Reference Organ for mouth, Female v1.0." https://doi.org/10.48539/HBM568.RFGM.978. Accessed on June 15, 2025. |
| 3D reference organ for omentum, Female, v1.0 | Heidi Schlehlein | Heidi Schlehlein. 2026. *3D reference organ for omentum, Female v1.0.* [https://doi.org/10.48539/HBM636.GWRW.698](https://doi.org/10.48539/HBM636.GWRW.698). Accessed on June 15, 2026. |
| 3D reference organ for omentum, Male, v1.0 | Heidi Schlehlein | Heidi Schlehlein. 2026. *3D reference organ for omentum, Male v1.0.* [https://doi.org/10.48539/HBM428.TMNG.749](https://doi.org/10.48539/HBM428.TMNG.749). Accessed on June 15, 2026. |
| 3D Reference Organ for Ovary, Female, Left, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Ovary, Female, Left v1.3." https://doi.org/10.48539/HBM695.KCXS.294. Accessed on December 15, 2024. |
| 3D Reference Organ for Ovary, Female, Right, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Ovary, Female, Right v1.3." https://doi.org/10.48539/HBM277.TVMB.676. Accessed on December 15, 2024. |
| 3D Reference Organ for Palatine Tonsil, Female, Left, v1.2 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Palatine Tonsil, Female, Left v1.2." https://doi.org/10.48539/HBM245.VCTP.795. Accessed on June 15, 2025. |
| 3D Reference Organ for Palatine Tonsil, Female, Right, v1.2 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Palatine Tonsil, Female, Right v1.2." https://doi.org/10.48539/HBM549.HTLQ.527. Accessed on June 15, 2025. |
| 3D Reference Organ for Palatine Tonsil, Male, Left, v1.2 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Palatine Tonsil, Male, Left v1.2." https://doi.org/10.48539/HBM366.GHGT.974. Accessed on June 15, 2025. |
| 3D Reference Organ for Palatine Tonsil, Male, Right, v1.2 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Palatine Tonsil, Male, Right v1.2." https://doi.org/10.48539/HBM867.FQCX.589. Accessed on June 15, 2025. |
| 3D Reference Organ for Pancreas, Female, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Pancreas, Female v1.3." https://doi.org/10.48539/HBM866.PNNZ.328. Accessed on June 15, 2024. |
| 3D Reference Organ for Pancreas, Male, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Pancreas, Male v1.3." https://doi.org/10.48539/HBM396.QWWJ.639. Accessed on June 15, 2024. |
| 3D Reference Organ for Pelvis, Female, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Pelvis, Female v1.3." https://doi.org/10.48539/HBM853.VCFM.778. Accessed on June 15, 2024. |
| 3D Reference Organ for Pelvis, Male, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Pelvis, Male v1.3." https://doi.org/10.48539/HBM384.SBWX.873. Accessed on June 15, 2024. |
| 3D Reference Organ for Placenta, Full Term, Female, v1.1 | Heidi Schlehlein | Schlehlein, Heidi. 2024. "3D Reference Organ for Placenta, Full Term, Female v1.1." https://doi.org/10.48539/HBM593.ZRJH.644. Accessed on June 15, 2024. |
| 3D Reference Organ for Prostate, Male, v1.2 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Prostate, Male v1.2." https://doi.org/10.48539/HBM545.CTNV.442. Accessed on June 15, 2024. |
| 3D Reference Organ for Renal Pelvis, Female, left, v1.0 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Renal Pelvis, Female, left v1.0." https://doi.org/10.48539/HBM425.ZSXF.722. Accessed on December 15, 2024. |
| 3D Reference Organ for Renal Pelvis, Female, right, v1.0 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Renal Pelvis, Female, right v1.0." https://doi.org/10.48539/HBM445.MNJL.333. Accessed on December 15, 2021. |
| 3D Reference Organ for Renal Pelvis, male, left, v1.0 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. "3D Reference Organ for Renal Pelvis, Male, Left v1.0." https://doi.org/10.48539/HBM636.ZFCT.453. Accessed on December 15, 2024. |
| 3D Reference Organ for Renal Pelvis, male, right, v1.0 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, Heidi Schlehlein, Bruce W. Herr II, Ellen Quardokus, Andreas Bueckle, and Katy Börner. 2024. [*HuBMAP CCF 3D Reference Object Library*.](https://humanatlas.io/3d-reference-library) Accessed on December 15, 2024. |
| 3D Reference Organ for Skin, Female, v1.5 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. *3D Reference Organ for Skin, Female v1.5*. https://doi.org/10.48539/HBM453.MVPL.398. Accessed on June 15, 2025. |
| 3D Reference Organ for Skin, Male, v1.4 | Kristen Browne; Heidi Schlehlein | Browne, Kristen. 2024. *3D Reference Organ for Skin, Male v1.4*. https://doi.org/10.48539/HBM953.DCMN.563. Accessed on June 15, 2025. |
| 3D Reference Organ for Small Intestine, Female, v1.2 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. *3D Reference Organ for Small Intestine, Female v1.2*. https://doi.org/10.48539/HBM784.FBXB.245. Accessed on June 15, 2024. |
| 3D Reference Organ for Small Intestine, Male, v1.2 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. *3D Reference Organ for Small Intestine, Male v1.2*. https://doi.org/10.48539/HBM789.XTDK.794. Accessed on June 15, 2024. |
| 3D Reference Organ for Spinal Cord, Female, v1.1 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. *3D Reference Organ for Spinal Cord, Female, v1.1*. https://doi.org/10.48539/HBM242.QQQB.777. Accessed on June 15, 2024. |
| 3D Reference Organ for Spinal Cord, Male, v1.1 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. *3D Reference Organ for Spinal Cord, Male, v1.1*. https://doi.org/10.48539/HBM575.VDJW.494. Accessed on June 15, 2024. |
| 3D Reference Organ for Spleen, Female, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. *3D Reference Organ for Spleen, Female v1.3*. https://doi.org/10.48539/HBM883.DZCZ.658. Accessed on June 15, 2024. |
| 3D Reference Organ for Spleen, Male, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. *3D Reference Organ for Spleen, Male v1.3*. https://doi.org/10.48539/HBM437.LMTZ.752. Accessed on June 15, 2024. |
| 3D Reference Organ for Sternum, Female, v1.0 | Heidi Schlehlein | Schlehlein, Heidi. 2024. *3D Reference Organ for Sternum, Female v1.0*. https://doi.org/10.48539/HBM669.VLNS.645. Accessed on December 15, 2024. |
| 3D Reference Organ for Thymus, Female, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. *3D Reference Organ for Thymus, Female v1.3*. https://doi.org/10.48539/HBM962.VFVM.626. Accessed on June 15, 2024. |
| 3D Reference Organ for Thymus, Male, v1.3 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. *3D Reference Organ for Thymus, Male v1.2*. https://doi.org/10.48539/HBM923.RZCC.934. Accessed on June 15, 2024. |
| 3D Reference Organ for Trachea, Female, v1.1 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. *3D Reference Organ for Trachea, Female v1.1*. https://doi.org/10.48539/HBM795.KFPV.358. Accessed on June 15, 2024. |
| 3D Reference Organ for Trachea, Male, v1.1 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. *3D Reference Organ for Trachea, Male v1.1*. https://doi.org/10.48539/HBM357.VGJC.676. Accessed on June 15, 2024. |
| 3D Reference Organ for Ureter, Female, Left, v1.2 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. *3D Reference Organ for Ureter, Female, Left v1.2*. https://doi.org/10.48539/HBM343.JGCD.345. Accessed on June 15, 2024. |
| 3D Reference Organ for Ureter, Female, Right, v1.2 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. *3D Reference Organ for Ureter, Female, Right v1.2*. https://doi.org/10.48539/HBM375.FNHZ.563. Accessed on June 15, 2024. |
| 3D Reference Organ for Ureter, Male, Left, v1.2 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. *3D Reference Organ for Ureter, Male, Left v1.2*. https://doi.org/10.48539/HBM434.VLQJ.299. Accessed on June 15, 2024. |
| 3D Reference Organ for Ureter, Male, Right, v1.2 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. *3D Reference Organ for Ureter, Male, Right v1.2*. https://doi.org/10.48539/HBM852.SVFJ.388. Accessed on June 15, 2024. |
| 3D Reference Organ for Urinary Bladder, Female, v1.2 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. *3D Reference Organ for Urinary Bladder, Female v1.2*. https://doi.org/10.48539/HBM595.LMKX.573. Accessed on June 15, 2024. |
| 3D Reference Organ for Urinary Bladder, Male, v1.2 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. *3D Reference Organ for Urinary Bladder, Male v1.2*. https://doi.org/10.48539/HBM722.RMHQ.397. Accessed on June 15, 2024. |
| 3D Reference Organ for Uterus, Female, v1.2 | Kristen Browne; Heidi Schlehlein | Browne, Kristen, and Heidi Schlehlein. 2024. *3D Reference Organ for Uterus v1.1*. https://doi.org/10.48539/HBM627.VTKD.892. Accessed on June 15, 2024. |

Tissue illustrations (creators and citation as given by HuBMAP):

| Illustration | Creators | Citation |
|---|---|---|
| 2D Ascending Thin Limb of Loop of Henle FTU for Kidney, v1.4 | Rachel Bajema | Bajema, Rachel. 2026. 2D Reference Ascending Thin Limb of Loop of Henle FTU for Kidney, v1.4. https://doi.org/10.48539/HBM783.MHQZ.685. Accessed on June 15, 2026. |
| 2D Cortical Collecting Duct FTU for Kidney, v1.5 | Rachel Bajema | Bajema, Rachel. 2026. 2D Reference Cortical Collecting Duct FTU for Kidney, v1.5. https://doi.org/10.48539/HBM334.XPNG.824. Accessed on June 15, 2026. |
| 2D Descending Thin Limb of Loop of Henle FTU for Kidney, v1.3 | Rachel Bajema | Bajema, Rachel. 2026. 2D Reference Descending Thin Limb of Loop of Henle FTU for Kidney, v1.3. https://doi.org/10.48539/HBM485.WZJH.976. Accessed on June 15, 2026. |
| 2D Inner Medullary Collecting Duct FTU for Kidney, v1.3 | Rachel Bajema | Bajema, Rachel. 2026. 2D Reference Inner Medullary Collecting Duct FTU for Kidney, v1.3. https://doi.org/10.48539/HBM837.WVQG.999. Accessed on June 15, 2026. |
| 2D Nephron Functional Tissue Unit (FTU) for Kidney, v1.3 | Rachel Bajema | Bajema, Rachel. 2026. 2D Reference Nephron FTU for Kidney, v1.3. https://doi.org/10.48539/HBM496.MJDK.347. Accessed on June 15, 2026. |
| 2D Outer Medullary Collecting Duct FTU for Kidney, v1.4 | Rachel Bajema | Bajema, Rachel. 2026. 2D Reference Outer Medullary Collecting Duct FTU for Kidney, v1.4. https://doi.org/10.48539/HBM839.RVZB.668) Accessed on June 15, 2026. |
| 2D Renal Corpuscle Functional Tissue Unit (FTU) for Kidney, v1.4 | Rachel Bajema | Bajema, Rachel. 2026. 2D Reference Renal Corpuscle FTU for Kidney, v1.4. https://doi.org/10.48539/HBM489.GJJK.324. Accessed on June 15, 2026. |
| 2D Thick Ascending Limb of Loop of Henle FTU for Kidney, v1.3 | Rachel Bajema | Bajema, Rachel. 2026. 2D Reference Thick Ascending Limb of Loop of Henle FTU, v1.3. https://doi.org/10.48539/HBM426.LDRT.823. Accessed on June 15, 2026. |
| 2D Crypt of Lieberkuhn FTU for Large Intestine, v1.4 | Rachel Bajema | Bajema, Rachel. 2026. 2D Crypt of Lieberkuhn FTU for Large Intestine, v1.4. https://doi.org/10.48539/HBM578.RMQR.736. Accessed on June 15, 2026. |
| 2D Liver Lobule Functional Tissue Unit (FTU) for Liver, v1.5 | Rachel Bajema | Bajema, Rachel. 2026. 2D Liver Lobule Functional Tissue Unit (FTU) for Liver, v1.5. https://doi.org/10.48539/HBM693.LTPG.393. Accessed on June 15, 2026. |
| 2D Bronchial Submucosal Gland FTU for Lung, v1.4 | Rachel Bajema | Bajema, Rachel. 2026. 2D Reference Bronchial Submucosal Gland FTU for Lung, v1.4. https://doi.org/10.48539/HBM287.HJJZ.687. Accessed on June 15, 2026. |
| 2D Alveolus of Lung Functional Tissue Unit (FTU) for Lung, v1.5 | Rachel Bajema | Bajema, Rachel. 2026. *2D Pulmonary Alveolus Functional Tissue Unit (FTU) for Lung, v1.5*. https://doi.org/10.48539/HBM949.RSKR.647. Accessed on June 15, 2026. |
| 2D Gingival Attachment for Mouth, v1.0 | Rachel Bajema | Bajema, Rachel. 2026. "2D Gingival Attachment for Mouth, v1.0." https://doi.org/10.48539/HBM756.HQHH.456. Accessed December 15, 2026. |
| 2D Parotid Gland Ducto-Acinar for Mouth, v1.3 | Rachel Bajema | Bajema, Rachel. 2026. "2D Parotid Gland Ducto-Acinar for Mouth, v1.3." https://doi.org/10.48539/HBM678.RNRX.857. Accessed December 15, 2026. |
| 2D Sublingual Gland Ducto-Acinar for Mouth, v1.3 | Rachel Bajema | Bajema, Rachel. 2026. "2D Sublingual Gland Ducto-Acinar for Mouth, v1.3." https://doi.org/10.48539/HBM487.XTJB.222. Accessed December 15, 2026. |
| 2D Submandibular Gland Ducto-Acinar for Mouth, v1.3 | Rachel Bajema | Bajema, Rachel. 2026. "2D Submandibular Gland Ducto-Acinar for Mouth, v1.3." https://doi.org/10.48539/HBM877.HBSC.856. Accessed December 15, 2026. |
| 2D Endocrine Pancreas FTU for Pancreas, v1.1 | Rachel Bajema | Bajema, Rachel. 2026. "2D Endocrine Pancreas FTU for Pancreas, v1.1." https://doi.org/10.48539/HBM639.SCCC.366. Accessed December 15, 2026. |
| 2D Exocrine Pancreas FTU for Pancreas, v1.0 | Rachel Bajema | Bajema, Rachel. 2026. "2D Exocrine Pancreas FTU for Pancreas, v1.0." https://doi.org/10.48539/HBM457.KKPV.336. Accessed December 15, 2026. |
| 2D Chorionic Terminal Villus Functional Tissue Unit (FTU) for Placenta, v1.0 | Rachel Bajema | Bajema, Rachel. 2026. 2D Chorionic Terminal Villus FTU for Placenta, v1.0. https://doi.org/10.48539/HBM735.LMSH.395. Accessed on June 15, 2026. |
| 2D Prostate Glandular Acinus FTU for Prostate, v1.3 | Rachel Bajema | Bajema, Rachel. 2026. 2D Prostate Glandular Acinus FTU for Prostate, v1.3. https://doi.org/10.48539/HBM346.TQTN.357. Accessed on June 15, 2026. |
| 2D Dermal Papilla FTU for Skin, v1.3 | Rachel Bajema | Bajema, Rachel. 2026. 2D Dermal Papilla FTU for Skin, v1.3. https://doi.org/10.48539/HBM223.PSTT.966. Accessed on June 15, 2026. |
| 2D Epidermal Ridge of Digit FTU for Skin, v1.3 | Rachel Bajema | Bajema, Rachel. 2026. 2D Reference Epidermal Ridge FTU for Skin, v1.3. https://doi.org/10.48539/HBM697.MRSV.939. Accessed on June 15, 2026. |
| 2D Hair follicle for Skin, v1.2 | Rachel Bajema | Bajema, Rachel. 2024. Skin, Hair Follicle 2D FTU v.1.2. https://doi.org/10.48539/HBM697.MRSV.939. Accessed on June 15, 2026. |
| 2D Intestinal Villus FTU for Small Intestine, v1.2 | Rachel Bajema | Bajema, Rachel. 2026. 2D Intestinal Villus FTU for Small Intestine, v1.2, https://doi.org/10.48539/HBM946.CQQC.734. Accessed on June 15, 2026. |
| 2D Red Pulp Functional Tissue Unit (FTU) for Spleen, v1.4 | Rachel Bajema | Bajema, Rachel. 2026. 2D Red Pulp Functional Tissue Unit (FTU) for Spleen v1.4. https://doi.org/10.48539/HBM452.BXTV.428. Accessed on June 15, 2026. |
| 2D White Pulp Functional Tissue Unit (FTU) for Spleen, v1.4 | Rachel Bajema | Bajema, Rachel. 2026. 2D White Pulp Functional Tissue Unit (FTU) for Spleen v1.4. https://doi.org/10.48539/HBM538.PHWH.575. Accessed on June 15, 2026. |
| 2D Thymus Lobule Functional Tissue Unit (FTU) for Thymus, v1.5 | Rachel Bajema | Bajema, Rachel. 2026. 2D Thymus Lobule Functional Tissue Unit (FTU) for Thymus, v1.5. https://doi.org/10.48539/HBM793.JJWN.944. Accessed on June 15, 2026. |
<!-- /generated -->

### BodyParts3D, release 3.0

- A whole-body model shown as a third, separate body (`data/body/bp3d/`, `data/catalog/body-bp3d.json`, `data/catalog/bp3d-files.json`): 934 part shapes with their English names and the source's part-of table.
- Required credit: **BodyParts3D, Copyright© The Database Center for Life Science licensed by CC Attribution-Share Alike 2.1 Japan.**
- License: Creative Commons Attribution-Share Alike 2.1 Japan (https://creativecommons.org/licenses/by-sa/2.1/jp/), as stated in the license file that comes with the files used. **Share-alike:** the files in `data/body/bp3d/` and the two catalogs named above are adaptations of BodyParts3D and are offered under the same license, whatever license the rest of this repository gets.
- Paper: Mitsuhashi N, Fujieda K, Tamura T, Kawamoto S, Takagi T, Okubo K. BodyParts3D: 3D structure database for anatomical concepts. Nucleic Acids Research 37 (Database issue), D782-D785, 2009. doi:10.1093/nar/gkn613. Archive record: doi:10.18908/lsdba.nbdc00837-000.
- Read from the copy at https://github.com/Kevin-Mattheus-Moerman/BodyParts3D (commit `2c83c698788cff57f6317bddcf712e7acfbea7d8`), whose owner converted the source's OBJ files (set `BodyParts3D_3.0_obj_95`) to binary STL.
- Changes: corners with identical coordinates merged, coordinates turned into metres with +Y up, grouped by the source's own table, Draco-compressed, a display colour given to each group. No simplification. 34 source triangles with no area are not drawn. Details in `data/PROVENANCE.md`.

### Uberon multi-species anatomy ontology

- Names and definitions of anatomical structures (`data/catalog/terms.json`, ids starting `UBERON:`).
- Source: https://github.com/obophenotype/uberon, file `src/ontology/uberon-edit.obo`, commit `c2b056ad56b0b74f0962c53bd309e207894f900b`.
- License: CC BY 3.0. Definitions are copied unchanged. They are written for many species, not only humans.

### Cell Ontology (CL)

- Names and definitions of cell types (`data/catalog/terms.json`, ids starting `CL:`).
- Source: https://github.com/obophenotype/cell-ontology, file `cl.obo`, commit `f96c28057d55c79ff737b764ebfc96bd69be00a3` (data-version releases/2026-11-13).
- License: CC BY 4.0. Definitions are copied unchanged.

### HuBMAP ASCT+B table for kidney, v1.9

- Cell-type markers in `data/catalog/markers.json`. Jain, Sanjay, M. Todd Valerius, Yongqun He, Tarek El-Achkar, Michael Eadon, and Jeffrey Spraggins. 2026. "HuBMAP ASCT+B Tables. Kidney v1.9." https://doi.org/10.48539/HBM743.MJQV.789. CC BY 4.0. Regrouped by cell type; content unchanged.

### Human Organ Atlas (ESRF, UCL)

- Three pieces of HiP-CT scans of one donor's kidney (`data/scan/`, `data/catalog/scans.json`): the kidney of body donor S-20-28, scanned at the European Synchrotron Radiation Facility, beamline BM05.
- Datasets: complete organ at 25 µm, https://doi.org/10.15151/ESRF-DC-2008212555; zoom VOI-04 at 2.5 µm, https://doi.org/10.15151/ESRF-DC-2191835557. The dataset pages ask that publications using the data cite these DOIs, and encourage citing the Human Organ Atlas paper, https://doi.org/10.1126/sciadv.adz2240.
- License: CC BY 4.0 ("These datasets are made freely available under the CC-BY-4.0 licence", dataset pages read 2026-12-18).
- Changes: cut to small boxes and reduced from 16 to 8 bits through the source's own display window. Details in `data/PROVENANCE.md`.

Nine whole organs (`data/scan/*.u8d.gz`, `data/catalog/organ-scans.json`), scanned at ESRF beamlines BM05 and BM18. License: CC BY 4.0, read in the DataCite record of each DOI on 2026-12-22. Changes: one reduced resolution level, cut to a box around the organ and reduced from 16 to 8 bits. [Methods](research/organ-scans.md).

<!-- generated:whole-scans -->
- Brain, donor LADAF-2021-17: "Overview at 42.4um of the brain of donor LADAF-2021-17, scanned at ESRF on beamline BM18." https://doi.org/10.15151/ESRF-DC-2313098569
- Heart, donor S-20-28: "Overview at 41.84um of the heart of donor S-20-28, scanned at ESRF on beamline BM18." https://doi.org/10.15151/ESRF-DC-2313098601
- Right lung, donor LADAF-2020-27: "Overview at 19.61um of the lung of donor LADAF-2020-27, scanned at ESRF on beamline BM18." https://doi.org/10.15151/ESRF-DC-2217843080
- Liver, donor LADAF-2020-27: "Overview at 25.25um of the liver of donor LADAF-2020-27, scanned at ESRF on beamline BM05." https://doi.org/10.15151/ESRF-DC-2217843064
- Spleen, donor LADAF-2022-16: "Overview at 15.75um of the spleen of donor LADAF-2022-16, scanned at ESRF on beamline BM18." https://doi.org/10.15151/ESRF-DC-2222697498
- Testis, donor LADAF-2021-17: "Overview at 9.595um of the testis of donor LADAF-2021-17, scanned at ESRF on beamline BM18." https://doi.org/10.15151/ESRF-DC-2222689456
- Uterus, donor AUMC-005: "Overview at 20.026um of the uterus of donor AUMC-005, scanned at ESRF on beamline BM18." https://doi.org/10.15151/ESRF-DC-2212115072
- Placenta, donor MR-1: "Overview at 19.19 um of the placenta of donor MR-1, scanned at ESRF on beamline BM18." https://doi.org/10.15151/ESRF-DC-2311938115
- Left eye, donor LADAF-2024-39: "Overview at 4.234um of the eye of donor LADAF-2024-39, scanned at ESRF on beamline BM18." https://doi.org/10.15151/ESRF-DC-2378105380
<!-- /generated -->

### Display previews

The 27 diagram thumbnails and two donor previews derive from the HuBMAP HRA files credited above (CC BY 4.0). The separate BodyParts3D preview retains the Database Center for Life Science credit and CC BY-SA 2.1 Japan terms. See the input hashes and rendering operations in [the preview manifest](data/catalog/previews.json).

### RCSB Protein Data Bank

- Twelve original coordinate files are bundled from [RCSB PDB](https://files.rcsb.org) with [checksums and download URLs](data/catalog/molecule-files.json). PDB data is CC0. Each entry's title and primary citation are shown beside the structure.

### Linked, not bundled

- OpenOrganelle (HHMI Janelia), Allen Cell Explorer (Allen Institute for Cell Science). The atlas only links to them. The full Human Organ Atlas volumes are also only linked.

## Software in `app/vendor/`

| Library | Version | License |
|---|---|---|
| three.js (core, OrbitControls, GLTFLoader, DRACOLoader, BufferGeometryUtils) | 0.170.0 | MIT |
| Draco decoder (from three.js examples) | as shipped with three.js 0.170.0 | Apache-2.0 |
| 3Dmol.js | 2.5.5 | BSD-3-Clause |

License files are kept next to each library.

## Scientific readers and derived displays

All images, measurements and derived mask displays retain their source terms. The [field manifest](data/catalog/field.json) records exact source links, transformations and checksums. [Preparation details](data/PROVENANCE.md) distinguish originals and derivatives.

- **Jakob Wasserthal, TotalSegmentator dataset v2.0.0**, s0768. [Zenodo record](https://doi.org/10.5281/zenodo.8367088) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Converted and windowed CT with separate binary segmentations. See [Wasserthal et al., Radiology: Artificial Intelligence (2023)](https://doi.org/10.1148/ryai.230024).
- **UCLA Consortium for Neuropsychiatric Phenomics LA5c Study**. [OpenNeuro ds000030, release R1.0.5](https://openneuro.s3.amazonaws.com/ds000030/ds000030_R1.0.5/uncompressed/dataset_description.json) under [ODC PDDL](https://opendatacommons.org/licenses/pddl/). Central T1 excerpt, reoriented, cropped and windowed.
- **HHMI Janelia Research Campus, COSEM**, jrc_hela-2, recon-1, crop1. [Open data record](https://registry.opendata.aws/janelia-cosem/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). FIB-SEM subvolume and two matching label crops. Instances combined by class and voxel boundaries rendered in the browser.
- **Human Protein Atlas**, [Uhlén et al., Science (2015)](https://doi.org/10.1126/science.1260419). [Reuse terms](https://www.proteinatlas.org/about/licence) and [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Unmodified tissue images and reduced navigation previews.
  - [Kidney AQP2](https://www.proteinatlas.org/ENSG00000167580-AQP2/tissue/kidney), HPA046834, [image](https://images.proteinatlas.org/46834/147521_A_8_5.jpg).
  - [Pancreas INS](https://www.proteinatlas.org/ENSG00000254647-INS/tissue/pancreas), HPA004932, [image](https://images.proteinatlas.org/4932/115849_A_3_3.jpg).
  - [Bone marrow HBB](https://www.proteinatlas.org/ENSG00000244734-HBB/tissue/bone+marrow), HPA043234, [image](https://images.proteinatlas.org/43234/116324_B_5_4.jpg).
- **de Boer P, Pirozzi NM, Wolters AHG, Kuipers J, Kusmartseva I, Atkinson MA, Campbell-Thompson M and Giepmans BNG**. [Large-scale electron microscopy database for human type 1 diabetes](https://doi.org/10.1038/s41467-020-16287-5), Nature Communications 11, 2475 (2020). [Figure 1](https://pmc-oa-opendata.s3.amazonaws.com/PMC7235089.1/41467_2020_16287_Fig1_HTML.jpg) unchanged under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- **Wagner P, Strodthoff N, Bousseljot R, Samek W and Schaeffter T**. [PTB-XL v1.0.1](https://doi.org/10.13026/x4td-x982), PhysioNet, 2020. [Dataset and citations](https://physionet.org/content/ptb-xl/1.0.1/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Low-rate 00001_lr waveform preserved. The browser displays samples in mV. See also [dataset article](https://doi.org/10.1038/s41597-020-0495-6) and [PhysioNet](https://doi.org/10.1161/01.CIR.101.23.e215).

The simplified HuBMAP navigation models retain CC BY 4.0 and the original creator credits above. **BodyParts3D, Copyright© The Database Center for Life Science licensed by CC Attribution-Share Alike 2.1 Japan.** The reduced BodyParts3D GLBs and preview are adaptations distributed separately under [the same license](https://creativecommons.org/licenses/by-sa/2.1/jp/). Geometry was simplified for navigation, compressed and assigned display colors. [Geometry manifest](data/catalog/detail.json).

## Regional anatomy and CT sections

**Visible Human CT** comes from Alan McCarville, University of Iowa (2023), [Visible Human Project CT Datasets Male and Female](https://doi.org/10.7910/DVN/3JDZCT), Harvard Dataverse V1, CC0 1.0. Original data from the [US National Library of Medicine Visible Human Project](https://www.nlm.nih.gov/research/visible/visible_human.html). We repacked intensities and generated reduced display grids. No institutional endorsement is implied.

**Regional viewer** adapts [Live Anatomy Atlas by Musi](https://github.com/musi27/live-anatomy-atlas/tree/a2b1f79ad94269ce78f7b10a36501644f874216e). The standalone program, its 273 study profiles, nerve maps, quizzes and our modifications remain GPL-3.0-or-later. See [source and change notice](app/vendor/regional/source/README.md), [downloadable corresponding source](app/vendor/regional/source.zip), [license](app/vendor/regional/source/LICENSE) and [dependency notices](app/vendor/regional/notices.txt).

**Regional geometry** credits Kousaku Okubo, Gauthier Kervyn, [Z-Anatomy](https://github.com/Z-Anatomy/Models-of-human-anatomy/tree/4a317a3b751835be3f4dcbc5550d3b7cd2cb8e97) and BodyParts3D © The Database Center for Life Science (DBCLS). Retained pre-2027 model derivatives remain [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). References include Brainder and White matter (University of Washington) and Cranial Nerves and Foramina (University of Dundee CAHID, CC BY 4.0). The [credit document](https://docs.google.com/document/d/1peWW_7IiVgTTAwcI_auv38YSJ6qGWRuTMxzzhkRpXIk/edit) names noncommercial kidney and internal ear material excluded here. Musi exported, simplified and compressed the geometry. Human Atlas filtered it. The search catalog retains each source's terms.

## Anatomy index and evidence review

Quardokus, Ellen, Bruce W. Herr II, Lisel Record and Katy Börner. 2026. [HuBMAP ASCT+B Tables](https://humanatlas.io/asctb-tables), HRA v2.6. The 42 table and relationship objects are distributed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). See [the table catalog](data/catalog/reference.json) for each author group, citation, version, DOI and source. The atlas converts records to searchable sparse JSON, indexes identifiers and flags unmatched terms. Source claims are independent of the atlas's editorial reviews.

The [claims](data/catalog/evidence.json) cite research, university material and Humanoit by link. The lab reuses the filtered Z-Anatomy meshes under CC BY-SA 4.0 with regional selections from Musi's GPL viewer. Its colors, controls and group choices are display aids. The [agent package](plugins/human-atlas/README.md) keeps separate origin notices and license terms.

## Isolated organs and cardiac studies

The [specimen manifest](data/catalog/specimens.json) records the originating files, hashes, source labels, phase and transformations. The displayed meshes and extracted time series are adaptations. No endorsement by the authors is implied. Keep the applicable attribution and license with every redistributed file.

- K. H. Höhne, B. Pflesser, A. Pommert, M. Riemer, T. Schiemann, R. Schubert, U. Schumacher and U. Tiede, VOXEL-MAN. [Segmented Internal Organs of the Visible Human Male, v1](https://doi.org/10.5281/zenodo.15882019), 2025, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Extracted label surfaces, combined selected named structures for browsing, compressed the meshes and retained the matching photographic RGB and 8-bit frozen CT samples. Navigation thumbnails render those meshes with the photographic colors.
- Rodero et al. [Virtual cohort of adult healthy four-chamber heart meshes from CT images](https://doi.org/10.5281/zenodo.4590294), case 01, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Extracted oriented boundaries per material and compressed them. The display uses rigid rotation.
- Tautz, Vellguth, Sündermann, Degener and Wamala. [CT segmented mitral valves in open state](https://doi.org/10.5281/zenodo.2702813), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Reindexed and compressed the 30 reconstructions. See [segmentation method](https://doi.org/10.1007/s11548-018-1831-6) and [observer variability](https://doi.org/10.1007/s11548-019-02012-1).
- Dr. W. Paul Segars, Center for Virtual Imaging Trials, Duke University, [Duke Heart 4D Labelmaps via MONAI Physio](https://github.com/Project-MONAI/monai-physio/blob/e9ac83f1edbec787b2f6f242f2feade7cbc45e33/data/Duke-Heart-4DLabelmaps/README.md), 2026.07.1, CC BY as stated by the provider. Reconstructed surfaces at two sampling intervals, counted label voxels, rendered a preview and encoded the five full-resolution labels for sections. Malin EJ, Ceritoglu C, Abadi E, Ratnanather JT, Samei E, Segars WP. [Library of realistic 4D digital beating heart models based on patient CT data](https://doi.org/10.1002/mp.17945). Med Phys. 2025, 52(7), e17945.
- Rodero et al. [Closed-loop cardiac cycle simulations in hypertrophic cardiomyopathy patients](https://doi.org/10.5281/zenodo.23058223), release 1.1.0, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Extracted one simulated beat from sample 843 in HCM2. See the [associated paper](https://doi.org/10.1016/j.yjmcc.2026.08.002).

## Breathing, optics and controls

- Alisha Duetschler, Miriam Krieger, Alina Giger, Rares Salomir, Christoph Jud, Philippe C. Cattin, Antony J. Lomax and Ye Zhang. [4DMRI moving lung meshes v1.0.0](https://doi.org/10.5281/zenodo.5016294), 2021, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Converted states 13–23 of volunteer MRI4 to GLB, removed unconnected points, reoriented, measured the mesh envelope and displacement, and rendered a thumbnail. See the [associated paper](https://doi.org/10.1002/mp.15591).
- Geoffrey Karl Aguirre, [gkaModelEye](https://github.com/gkaguirrelab/gkaModelEye/tree/15cabea5e050c5cded9a31bed64b9e66e74c2f93), [MIT](data/eye/LICENSE.md). Adapted the human optical model, generated surfaces and ray diagrams, and rendered an eye thumbnail. See [methods](research/eye.md).
- Ylem, [030608 Pupil.jpg](https://commons.wikimedia.org/wiki/File:030608_Pupil.jpg), 21 March 2008, public domain. The original file is intact. UV mapping uses a sampled iris ring for illustration.
- [Lucide](https://lucide.dev/license) 1.94.0, [ISC and MIT](app/vendor/icons/license-lucide.txt), and [Health Icons](https://healthicons.org/) 3.1.0, [CC0](app/vendor/icons/license-healthicons.txt). Selected outline paths are sized by the app.
- The Jost Project Authors, [Jost](https://github.com/indestructible-type/Jost) 3.710, [SIL Open Font License 1.1](app/fonts/OFL.txt). Packed as WOFF2 for the web. The outlines and weights are unchanged. Two characters that Uzbek needs, U+02BB and U+02BC, point to quotation marks that the font already draws, and the empty signature table is left out.

## Moving scans

- Christoforos Galazis, Samuel Shepperd, Emma Brouwer, Sandro Queirós, Ebraham Alskaf, Mustafa Anjari, Amedeo Chiribiri, Jack Lee, Anil Bharath and Marta Varela. [Aladdin left atrial cine MRI](https://doi.org/10.5281/zenodo.13645121), 3 September 2024. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The atlas retains HLTH01's 20 registered reference masks and MRI crops as indexed grayscale, run-length volumes and colored GLBs. [Methods and transformations](research/cine-heart.md).
- Martin Schilling, Martin Uecker and Christina Unterberg-Buchwald. [Assessment of deep learning segmentation in cine and real-time heart MRI](https://doi.org/10.5281/zenodo.10639392), version 1.1.0, 9 February 2024, and [the paper](https://doi.org/10.1038/s41598-024-54164-z) by Schilling, Unterberg-Buchwald, Lotz and Uecker. [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The atlas cropped the films around the heart, stored them as 8-bit WebP, resampled the outlines to 48 places and built surfaces between the slices. [Methods and changes](research/heart-films.md).
- Hugo, G. D., Weiss, E., Sleeman, W. C., Balik, S., Keall, P. J., Lu, J., & Williamson, J. F. (2016). [Data from 4D Lung Imaging of NSCLC Patients (Version 2)](https://doi.org/10.7937/K9/TCIA.2016.ELN8YGLE) [Data set]. The Cancer Imaging Archive, [4D-Lung](https://www.cancerimagingarchive.net/collection/4d-lung/), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Adapted ten phases of one scan to windowed grayscale, rasterized treatment contours, GLBs and cropped, subsampled backgrounds. [Methods and transformations](research/breath-images.md). Follow [TCIA's data use policy](https://www.cancerimagingarchive.net/data-usage-policies-and-restrictions/), including the prohibition on identifying participants.

The two previews use the first reconstruction of each study. The search index includes names, phases, provenance and label-derived volumes. These changes do not imply endorsement by the original authors.

## Organ pages

All seven sources are under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The atlas selected, cropped, resampled and compressed them as listed in [the method note](research/organ-pages.md). The authors do not endorse these changes.

- Jasper W. van der Graaf, Miranda L. van Hooff, Constantinus F. M. Buckens, Matthieu Rutten, Job L. C. van Susante, Robert Jan Kroeze, Marinus de Kleuver, Bram van Ginneken and Nikolas Lessmann. [SPIDER, lumbar spine segmentation in MR images](https://doi.org/10.5281/zenodo.8009680), 2023, and [the paper](https://doi.org/10.1038/s41597-024-03090-w).
- Wilhelm Wimmer, Lukas Anschuetz, Stefan Weder, Franca Wagner, Hervé Delingette and Marco Caversaccio. [Human Bony Labyrinth](https://doi.org/10.5281/zenodo.3355272), version 1.0, 2019, and [the paper](https://doi.org/10.1016/j.dib.2019.104782).
- Brian J. Caffrey, Alexander Maltsev, Marta Gonzalez-Freire, Lisa M. Hartnell, Luigi Ferrucci and Sriram Subramaniam. [Human skeletal muscle in FIB-SEM images, 1 of 6](https://doi.org/10.5281/zenodo.5873883), 2019.
- FIB-SEM Technology Group, CellMap Project Team, Davis Bennett, Harald Hess, Amalia Pasolli, Gleb Shtengel, Aubrey Weigel and C. Shan Xu. [jrc_hela-2](https://doi.org/10.25378/janelia.13114211), version 2, 2024.
- Patrick Wagner, Nils Strodthoff, Ralf-Dieter Bousseljot, Wojciech Samek and Tobias Schaeffter. [PTB-XL 1.0.3](https://doi.org/10.13026/kfzx-aw45), PhysioNet, 2022, and [the paper](https://doi.org/10.1038/s41597-020-0495-6).
- Alexander Breen, Diana De Carvalho, Martha Funabashi, Greg Kawchuk, Isabelle Pagé, Arnold Y. L. Wong and Alan Breen. [A reference database of standardised continuous lumbar intervertebral motion analysis for conducting patient-specific comparisons](https://doi.org/10.3389/fbioe.2021.745837), 2021. The atlas took the average share of four joints from the table of the supplement and scales the sum to 100%.
- Alessandro Santuz, Lars Janshen, Leon Brüll, Victor Munoz-Martel, Juri Taborri, Stefano Rossi and Adamantios Arampatzis. [Muscle activation patterns for locomotion](https://doi.org/10.5281/zenodo.6655815), version 2.0.0, 2022, and [the paper](https://doi.org/10.1371/journal.pone.0269417).

## Motion and flow

- Walking geometry, kinematics, model outputs and observations adapted from the [OpenSim Moco example](https://github.com/opensim-org/opensim-core/tree/7e60ab548bd77562a78d1fdac1447a7bec64c17f/OpenSim/Examples/Moco/example3DWalking), Stanford and the OpenSim contributors. [Apache 2.0](data/gait/LICENSE.txt) and [upstream notices](data/gait/NOTICE). [Methods and papers](research/gait.md) describe pose sampling and model-derived traces.
- [Tianai Wang, 2025](https://doi.org/10.5281/zenodo.14826188) and [Mahta Haghighat Ghahfarokhi, 2026](https://doi.org/10.5281/zenodo.23161312). Two independent MRI velocity sources, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Grid extraction, compact encoding, speed calculation and plots by the atlas. See [methods](research/flow.md).
- [Kist, Dürr, Schützenberger and Döllinger, 2021](https://doi.org/10.1038/s41598-021-93149-0), Scientific Reports, © The Authors. OpenHSV Supplementary Movie 1, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Original video, plus atlas playback metadata and a fixed-region luma trace. [Method](research/voice.md).

Atlas thumbnails and portable signal extracts retain the source terms.

## Torso, running, squatting and cardiac video

- [TotalSegmentator 2.0.1](https://doi.org/10.5281/zenodo.10047292), Jakob Wasserthal, University Hospital Basel, 2023, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Atlas adaptations include compressed meshes, gray mapping, cropped scan context, grouped navigation and label measurements. See the [109-label CT study](research/ct-atlas.md).
- [OpenSim running example](https://github.com/opensim-org/opensim-core/tree/7e60ab548bd77562a78d1fdac1447a7bec64c17f/Applications/CMC/tests/resources), Stanford University and the Authors, [Apache 2.0](data/running/LICENSE.txt) with [notice](data/running/NOTICE). Credit Hamner, Seth and Delp. Atlas adaptations include fitted poses, screened model paths and series from provided external loads. See [running](research/running.md).
- [OpenCap squat example](https://github.com/opencap-org/opencap-processing/tree/72b5416bf6172fe3d9b42b01e1a02252362b20fc/Moco), Ong, Falisse, Uhlrich, Stanford University, the OpenSim model authors and contributors. Sampled motions and derived model geometry under the [OpenCap](data/squat/LICENSE.md) and [OpenSim](data/squat/LICENSE.txt) Apache 2.0 licenses and [notice](data/squat/NOTICE). See [squatting](research/squat.md).
- [Suleiman, Kaemmerer, Fechner, Nooh, Weyand and Heim, 2023](https://doi.org/10.3390/jcm12196325), J. Clin. Med., MDPI, Video S1, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [excerpt](research/scope-heart.md) retains full-frame color, omits sound, resets the presentation clock, and is re-encoded. Luma and controls added by the atlas.

The same terms apply to thumbnails and offline extracts. No cardiac surgery thumbnail is distributed.

## Brain MRI and clinical airway video

[Tourbier and Hagmann, CHUV, 2021](https://doi.org/10.5281/zenodo.5790821) released the Sample Multi-Modal BIDS dataset 2.1 under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The atlas uses selected intracranial FreeSurfer data from that release. It reorients the grid, zeros the background, generates meshes and sections, and adds label counts, grayscale samples and a preview. [Brain MRI methods](research/brain-mri.md).

[Padidela et al., 2020](https://doi.org/10.1186/s13023-020-01483-9), Orphanet Journal of Rare Diseases, Additional file 1, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The atlas repackages the original video without container metadata, displays a cropped optical field, measures luma and identifies the nearest visual matches to Figure 3. [Clinical context and methods](research/airway.md).

### Shoulder motion

Klevis Aliaj, Heath B. Henninger, Hema Sulkar and Christopher Kolz, [shoulder kinematics from biplane fluoroscopy](https://doi.org/10.5281/zenodo.7542486), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The atlas keeps two bone surfaces and five trials of one participant, changes the display orientation, and calculates angles, bone distances and a 20-participant comparison. [Changes and interpretation](research/shoulder.md).

### Pupil response

Giacomo Vecchieschi, Raffaele Mazziotti, Alessandro Benedetto and Letizia Ingenito, [MEYELens data](https://doi.org/10.5281/zenodo.18429496), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The atlas rebases time, selects four signals from single_plr/05.csv, marks ten intervals and renders an equal-area circle and curves. [Changes and interpretation](research/pupil.md).

The [dissection gallery](research/dissection.md) reuses the previously credited [Höhne et al., Segmented Internal Organs of the Visible Human Male, v1](https://doi.org/10.5281/zenodo.15882019), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Derivatives include regional groupings, images of lit surfaces, cropped single-plane photographs and matching grayscale sections.
