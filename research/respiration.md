# What moves in the lung view

[4DMRI moving lung meshes v1.0.0](https://doi.org/10.5281/zenodo.5016294) contains time-resolved surfaces from five human volunteers. The atlas follows a single breath from volunteer MRI4. In the front view the person's left lung appears on the viewer's right. Either side can be isolated.

The authors manually outlined the lungs at end exhalation and end inhalation. They smoothed and downsampled the reference masks, made triangular surfaces and used deformable image registration to estimate motion across the MRI series. The atlas plays their **end-exhalation reference** mesh sequence. Each state is a motion estimate based on imaging. The [study, section 2.1](https://pmc.ncbi.nlm.nih.gov/articles/PMC9313613/) also describes synthetic CT phantoms, a separate product outside this view.

## How to read one cycle

The source [archive](https://zenodo.org/records/5016294/files/4DMRI_moving_lung_meshes-v1.0.0.zip) README, tables 1 and 2, identifies MRI4 states 13 and 18 as the reference breathing extremes. The atlas shows states 13 through 23 in sequence. The intermediate captions track the direction of change in the enclosed volume. The acquisition has an effective rate of 2.25 states per second. Times start at state 13. The loop restarts after about 4.89 seconds, replacing the next recorded state with the first. The join is a replay choice. The atlas creates no in-between lung shapes.

| Source state | Time from start | Left mesh | Right mesh | Left manual mask | Right manual mask |
| --- | ---: | ---: | ---: | ---: | ---: |
| 13 · End exhalation | 0 s | 1,269 mL | 1,422 mL | 1,291 mL | 1,446 mL |
| 18 · End inhalation | 2.22 s | 1,554 mL | 1,727 mL | 1,612 mL | 1,795 mL |

**The displayed volume estimates the space within the mesh.** The original manual mask volumes come from counting foreground voxels on a 3.125 mm isotropic grid. The atlas rebuild checks those counts against the published values. The mesh volumes come from summing signed tetrahedron volumes on each closed surface. The processed surfaces enclose less space at both reference states. Combined values are rounded after adding the two sides, so they can differ from the sum of the displayed values by 1 mL.

The largest estimated surface vertex displacements from state 13 to state 18 are approximately 25.5 mm on the left and 20.7 mm on the right. They describe this registration and this one volunteer. Measurement accuracy is limited by image resolution, segmentation, smoothing and registration. The number of displayed decimals conveys rounding only.

These surfaces show the outer envelope. They contain no optical texture, individual lobes, branching airways, diaphragm, blood flow, alveolar detail, airflow or gas exchange. They cannot establish tidal gas volume, a breathing norm or a clinical diagnosis. The atlas keeps other donors' detailed anatomical models separate.

## Reproduce the conversion

With the [pipeline](../pipeline/README.md) dependencies and curl installed, run the following from the repository root.

```sh
node pipeline/build-respiration.mjs
node tests/check-respiration.mjs
```

The builder downloads 525,825 bytes in five pinned ranges of the versioned ZIP. Each range is verified with SHA-256 before decompression. The [catalog](../data/catalog/respiration.json) lists the Zenodo archive MD5, the fetched range hashes, masks, source VTK member hashes and derived GLB hashes. The working cache lives under `pipeline/.cache/respiration/`.

1. Read both sides of `EndExhalation/MRI4/MovingMRmesh`. Verify each state's triangle indices against the corresponding left or right reference surface. Keep all 464 left and 486 right surface vertices, with 924 and 968 triangles respectively. Omit the 369 left and 408 right unconnected interior grid points.
2. Interpret the source mask's identity direction matrix using the [ITK physical coordinate convention](https://simpleitk.org/doxygen/latest/html/classitk_1_1simple_1_1DICOMOrientImageFilter.html). Map millimetres to metres as `(x, z, −y) / 1000` for all states. Positive axes in the viewer point toward the subject's left, head and front. Convert the two source directory names to stable node keys `breath-left` and `breath-right`. Preserve original face order, origin and physical proportions.
3. Compare corresponding vertices with state 13, calculate enclosed volumes and emit a pair of indexed float32 surfaces for each state. The offline test reads the binary GLBs independently, checks closure and winding, and recomputes volumes by integrating flux through the triangles. It also checks the model tree, timing, scale, side labels and peak displacement.

## Sources and reuse

The data are adapted from Alisha Duetschler, Miriam Krieger, Alina Giger, Rares Salomir, Christoph Jud, Philippe C. Cattin, Antony J. Lomax and Ye Zhang (2021), [4DMRI moving lung meshes v1.0.0](https://doi.org/10.5281/zenodo.5016294), Zenodo. The [record](https://zenodo.org/records/5016294) licenses the data under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The authors request citation of Duetschler, Bauman, Bieri et al. (2022), [Synthetic 4DCT(MRI) lung phantom generation for 4D radiotherapy and image guidance investigations](https://doi.org/10.1002/mp.15591), *Medical Physics*.

A distinct candidate for image-based sections is Hugo et al., [4D-Lung v2](https://www.cancerimagingarchive.net/collection/4d-lung/) (2016), [DOI 10.7937/K9/TCIA.2016.ELN8YGLE](https://doi.org/10.7937/K9/TCIA.2016.ELN8YGLE). TCIA lists CC BY 3.0 and required citation for the CT and radiation therapy structure sets. Its ten phase bins come from patients receiving treatment for lung cancer. A future comparison would require matching each contour to its own CT series and labeling the clinical context. No images or contours from that cohort are included in this MRI sequence.
