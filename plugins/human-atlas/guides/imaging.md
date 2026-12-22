# Medical images and segmentation

Use this to teach scan reading, test a viewer or try a segmentation method.

```
atlas_export { ids: ["organ:ct-atlas"], out: "/absolute/path/ct", format: "nrrd" }
```

You get `torso-image.nrrd`, `torso-labels.nrrd`, a JSON file with the name of each label value, and credits. `organ:brain-mri` works the same way.

- Space is left, posterior, superior, in millimetres. 3D Slicer opens both files. Load the labels as a segmentation.
- CT values are 8-bit gray. 0 is −1000 HU or less, 255 is 1000 HU or more. One step is about 8 HU. Use the [original](https://doi.org/10.5281/zenodo.10047292) for measurements of density.
- A voxel named twice in the source keeps the smaller part. `voxelsNamedTwice` counts them.
- Software helped to make the labels. Do not use them as the truth for a new method. A public model may also have trained on the same scan.

Other scans can be viewed in the atlas but not exported as a grid: nine whole organs, a cine heart, a breathing chest and the frozen sections. `atlas_get` gives their source link.
