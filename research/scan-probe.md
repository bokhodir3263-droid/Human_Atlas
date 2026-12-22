# What the crosshairs measure

Open [the heart in torso CT](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/ct-atlas?voxel=130,299,146) or [a sample in the left hippocampus](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/brain-mri?voxel=160,143,114&enlarge=1). **Probe** ties the three cross-sections and the 3D cut to one grid cell. The turquoise ring marks its projected position, even when another structure is in front. It is a locator. It does not assert that the point belongs to the surface under the ring.

1. Select a label in the tree and turn on **Probe**. The viewer picks an example inside a visible mask. A group uses the largest visible mask in that group by voxel count. With nothing selected, it chooses the largest visible mask. The sample lies midway along the horizontal run containing the median voxel in file order. It has no special anatomical significance.
2. Click the image in any thumbnail to change the point, or click the plane caption to change the slicing direction alone. Enlarge a plane to place the point precisely. Arrow keys move within the image, and Page Up and Page Down change the active slice index.
3. Choose **Measure** to anchor the first point. A second click gives the straight-line 3D separation between voxel centers. The amber reference and line appear only where both points intersect a plane. Selecting the distance again clears it. A copied link stores both indices.
4. During playback the indices stay fixed in the image grid. Tissue can move past the probe. No tracking, strain, blood velocity or tissue trajectory follows from the intensity trace at this location.

## Reading values

| Dataset | Step along displayed X, Y, Z in mm | Values |
|---|---|---|
| [Frozen specimen](textures.md) | 1, −1, 1 | Recorded RGB bytes in a visible label. Switching to frozen CT reports its separate 8-bit value. |
| [Torso CT](ct-atlas.md) | 1.5, 1.5, 1.5 | Windowed gray. Unlabeled background excludes slices 406–418. A retained mask may still provide an exact sample there. |
| [Brain MRI](brain-mri.md) | 1, 1, 1 | Normalized grayscale inside a visible label. Masked exterior zeros are withheld. |
| [Left atrium](cine-heart.md) | about 1.72, 2, 1.72 | Display grayscale at the selected phase in the acquisition crop. |
| [Breathing CT](breath-images.md) | 0.9766, 3, 0.9766 | Full-resolution windowed gray in visible masks. The subsampled background contributes only at exact retained locations. |

Index X is a column, Y a slice and Z a row in the exported display grid. Indices start at zero. The storage order is slice, row, column. The [VOXEL-MAN stack](https://www.virtual-body.org/segmented-internal-organs/faq/) runs from superior to inferior. Cine MRI uses its own oblique grid. These indices have no shared patient coordinates across studies.

For grid step vector *s*, the distance between samples *a* and *b* is √Σᵢ((aᵢ − bᵢ)sᵢ)². The viewer uses the stored step values before rounding. A 3-by-4 index offset in the coronal plane gives 5 mm on the brain grid and 7.5 mm on the torso CT grid. The tenth-millimeter display increment provides consistent formatting. Physical precision is limited by sampling, reconstruction, registration and where the viewer placed each point. These are educational grid measurements only.

**No visible label** means no currently shown mask at the index. Several masks can intersect. The readout lists all matching visible labels, including overlaps. A background pixel may still be available independently from the scan context. **No exact sample** leaves that value empty, even if nearby background samples fill the display. Gray values are 8-bit display codes with study-specific processing. They cannot be used as calibrated Hounsfield units or compared across recordings.

The [browser and agent checks](../tests/check-probe.mjs) compare independently decoded samples, axis directions, spacing, mask visibility, cropped context, phase changes and saved links. [Agent controls](../docs/agents.md#inspect-a-voxel) expose the same calculations.

## Magnification and grayscale contrast

Open [a magnified brain section](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/brain-mri?voxel=160,143,114&enlarge=1&mag=4&black=20&white=125) or [a matching frozen chest CT](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/sio-set-chest?voxel=295,141,138&enlarge=1&mag=2&ct=1&white=160). These links use example display settings for exploration. Neither setting is a clinical window.

Choose **+** or **−** below the enlarged section for 1×, 2×, 4× or 8×. The viewer takes a rectangular crop centered on the crosshairs and constrains it to the slice bounds. Pixel edges stay discrete. Small or odd-sized planes use whole cells, so the crop can differ slightly from the nominal factor. Click in a thumbnail to navigate farther than the current crop. The magnification number resets to the whole plane.

The display button shows the black and white levels for grayscale views. Move the sliders to adjust contrast. **Reset** restores the input code range 0–255. The mapping clamps round(255 × (value − black) / (white − black)) to 0–255 for opaque grayscale pixels in the enlarged plane. Teal outlines, transparency, RGB photographs, thumbnail pixels and the 3D model are independent. The original stored gray value still appears under **Probe**. Values clipped during source conversion cannot be recovered by adjusting the sliders. Magnification adds no spatial information.

## Interactive section benchmark

The enlarged plane covers the 3D canvas. The viewer now skips those hidden 3D draws, reuses static planes if their input is unchanged and preserves unchanged tree rows. Leaving the plane requests a fresh 3D frame. Moving volumes bypass the static plane cache.

One [sequential local comparison](../tests/bench-sections.mjs) in Chrome with SwiftShader at 1400 × 890 switched four viewer scripts between revision `7d608b5` and the optimized version. Each study used five warm-up inputs followed by 26 slider changes. The table gives the upper median elapsed time from dispatch to the next animation callback.

| Enlarged view | Before | After |
| --- | ---: | ---: |
| Brain MRI | 734.7 ms | 57.8 ms |
| Torso CT | 845.8 ms | 162.9 ms |
| Frozen chest | 918.9 ms | 53.9 ms |

For all three final cuts the indices, voxel counts and raw pixel hashes of the three thumbnails and enlarged plane matched. The comparison covers those 12 final images only. Timing varies with system load. It excludes physical display latency and cannot predict phone performance or 3D playback speed. Torso CT still has noticeable delay.
