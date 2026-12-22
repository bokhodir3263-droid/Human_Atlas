# Whole organs in 3D X-ray scans

[Open the scans](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/scan). Nine whole organs from seven donors can be cut open along any file axis, turned, and read slice by slice. They come from the [Human Organ Atlas](https://human-organ-atlas.esrf.fr/), which scans donated organs with a method called hierarchical phase-contrast tomography (HiP-CT) at the European Synchrotron. License: CC BY 4.0. [Walsh et al. (2026)](https://doi.org/10.1126/sciadv.adz2240) describe the collection.

| Organ | Donor | Voxel in the atlas | Finest scan at the source |
|---|---|---|---|
| Brain | LADAF-2021-17, male, 63 | 339 µm | 42 µm |
| Heart | S-20-28, male, 84 | 335 µm | 42 µm |
| Right lung | LADAF-2020-27, female, 94 | 628 µm | 20 µm |
| Liver | LADAF-2020-27, female, 94 | 404 µm | 25 µm |
| Spleen | LADAF-2022-16, male, 75 | 252 µm | 16 µm |
| Testis | LADAF-2021-17, male, 63 | 154 µm | 10 µm |
| Uterus | AUMC-005, female, adult | 320 µm | 20 µm |
| Placenta | MR-1, no donor details given | 614 µm | 19 µm |
| Left eye | LADAF-2024-39, male, 82 | 135 µm | 4 µm |

The finest scans are far too large to bundle. Each dataset DOI in the information panel leads to the full volume.

## Read the images

- Brightness is X-ray phase contrast in a fixed organ, not a clinical CT value. Compare brightness inside one scan only.
- The donors had illnesses. The panel repeats what the source records. For example, the uterus record names adenomyosis, and the heart donor died of COVID-19. Do not read any scan as a normal reference.
- The files do not say how their axes lie in the body. The atlas gives no left, right, front or back. The 3D view treats the file axes as right-handed.
- No structure is named, because the files carry no labels.

## What the 3D view does

The flat cut face shows the stored gray values. Behind it, the view shades voxels at or above a **display level**. The level starts at the value that best splits the scan into two gray groups ([Otsu's method](https://doi.org/10.1109/TSMC.1979.4310076) on 2 × 2 × 2 voxel means). It marks no tissue boundary. The lung starts at a higher level because the scan container would otherwise surround it. Only the densest airway and vessel walls remain there.

Loose pieces are hidden at first. The view keeps the connected piece with the most voxels in the middle half of the box, plus the space it encloses. A checkbox shows everything and states the hidden share. The stored voxels never change. The opening angle, shading color and light are presentation choices.

## How the files are made

`pipeline/build-organ-scans.py` reads one of the source's own resolution levels, cuts a box around the organ, and maps the 16-bit values to 8 bits. It does not resample, smooth or segment. The value range comes from percentiles of each box, because the source's viewer settings could not be read. Values outside the range show as full black or white. In several scans most of the black voxels are the liquid or gel around the organ. Bright values are cut off less often: 0.1% to 1.8% of the voxels, and 5% in the lung and testis. The information panel and the catalog give each range and both shares.

Box edges were checked on slices of the full level. The heart box cuts the great vessels near the top of the scan, where the scan itself ends close to them.

```sh
uv run pipeline/build-organ-scans.py
node pipeline/write-credits.mjs
node tests/check-organ-scans.mjs
```

The license was read in the DataCite record of every DOI. A left lung scan and other older scans have no license entry there and were left out. Prostate and colon scans were tested and left out: the prostate was hard to recognize at this size, and the colon box cut through loops of bowel.
