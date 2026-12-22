# Photographic dissection

Choose **Anatomy → Dissection** or use **Dissections** inside a specimen view. Search for an organ or region and choose a starting view. The three modes show the same set of structures in one frozen individual.

- **3D** opens the original 1 mm label surfaces together. Light and interpolation affect the appearance of the surface colors. Use the tree to highlight, hide, isolate or separate any group.
- **Color slice** opens one coronal section using the recorded color samples. Use the slide control to move through the volume or switch to an axial plane to follow the original stack.
- **Frozen CT** shows the corresponding 8-bit CT at those same voxel locations. The **Probe** readout uses the exact stored value. A point outside all visible labels has no measurement.

[Höhne and colleagues](https://www.virtual-body.org/segmented-internal-organs/) released 774 registered triplets of images for the Visible Human Male. Their [methods and limitations](https://www.virtual-body.org/segmented-internal-organs/faq/) describe the alignment of the reduced photographs to the frozen CT. The [CC BY 4.0 archive](https://doi.org/10.5281/zenodo.15882019) and [the original texture audit](textures.md) document the individual files. The common coordinate system makes it possible to combine the 169 existing models without moving them. The 16 views reuse 191 named surfaces. A structure in several views belongs to the same donor and segmentation each time.

## Try three comparisons

1. Open [the chest](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/sio-set-chest?voxel=295,141,138&enlarge=1). Switch between **Specimen color** and **Frozen CT**. Keep the same grid location. Turn off **Lungs** in the tree. Only the retained labels contribute samples.
2. Open [the myocardium in context](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/sio-set-heart?voxel=360,196,189&enlarge=1) and [the same point in the heart specimen](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/sio-heart-and-pericardium?voxel=360,196,189&enlarge=1). Both report RGB (97, 53, 40) and CT code 79. The viewing window changes with the structures shown.
3. Inspect [both kidneys with the vessels](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/sio-set-kidneys). Isolate either kidney or use **Separate** to inspect the component surfaces. Displaced positions are illustrative. Reassemble before measuring.

## Limits

The torso crop excludes much of the body. Some models reach an acquisition boundary. The source panel names these labels in each view. The groups organize the available structures for inspection. They cannot establish vessel connectivity, innervation, biomechanical attachment or segmentation accuracy. The artery, vein, lumen and tissue labels have different granularity. Several source components combine multiple mask codes. Blue patches or changes in color do not identify blood oxygenation.

The photo and CT images are aligned only within this specimen. The tissues were frozen. The atlas does not project this donor's colors onto a breathing lung, beating heart or walking skeleton from a different study. Use the motion studies for separate recordings. No hidden anatomy is filled in.

## How the previews and data are checked

The [assembly builder](../pipeline/build-assemblies.mjs) validates the reference models, grid, geometry digests and membership. A region retains every triangle and every original sample in the included parts. Files load by region. The largest scene has about 4.5 million triangles. A single isolated organ can load a much smaller subset.

The [plate builder](../pipeline/build-dissection.py) counts occupied voxels on each coronal plane, selecting the maximum count and breaking ties at the lower row index. It writes lossless PNGs with transparency outside the masks and crops the empty margin. No projection combines adjacent planes. The launch point is a labeled sample nearest to the arithmetic mean of the occupied pixels. It is an entry point for viewing, with no anatomical priority.

The [checks](../tests/check-dissection.mjs) verify each region's membership, coverage, three image hashes and dimensions. The paired browser compares the actual cross-section counts and example RGB values with the independent offline decoder, checks frozen CT, and exercises search, isolation, resets and separation. See the [probe measurement limits](scan-probe.md).
