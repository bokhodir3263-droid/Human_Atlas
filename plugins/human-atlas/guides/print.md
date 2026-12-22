# 3D printing

Use this for teaching models and exhibits.

```
atlas_export { ids: ["organ:sio-left-kidney"], out: "/absolute/path/print", format: "stl", up: "z" }
```

- These STL files are millimetres with Z up, at real size. The format does not store a unit, so tell the slicer millimetres.
- Look for `closed: true` in `atlas.json`. A slicer needs a closed solid. All parts of `organ:sio-…`, `organ:ct-atlas`, `organ:brain-mri` and `organ:ct-breath` are closed. About half of the `body:female:` and `body:male:` parts are not.
- Each part is one file. Neighbouring parts touch or overlap a little. Print them apart or join them in your modeller.
- `organ:sio-left-kidney` is two solids. The medulla fills a hollow in the kidney body, so the whole organ is both volumes together, about 183 ml. Join the two before printing.
- A part marked `cropped` ends at the edge of the scan. Its flat end is not anatomy.
- The surfaces follow voxels of 1 to 1.5 mm. Smoothing makes them nicer and moves the surface. Say so on the label.
- Write the credits from `CREDITS.md`, with Human Atlas and the authors of the model, on the base or on a card.

Do not use a print for fitting, planning or treating anyone.
