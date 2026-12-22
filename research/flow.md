# Blood velocity over one cycle

These two studies describe different people and different coordinate systems. They have no spatial or temporal registration to each other, the atlas hearts or the lung models. Each sample gives velocity at a fixed position. Following the same point over time shows how the local velocity changes. It cannot track one blood cell.

| Example | Positions per phase | Timing | Quantity displayed |
| --- | ---: | --- | --- |
| H-25 aortic inlet | 254 in one plane | 16 source times, 44.625 ms apart | Speed in mm/s and signed component w in mm/s |
| Case 20 cardiovascular magnetic resonance (CMR) | 10,578 in one fixed 3D mask | 20 phases, about 34.09 ms apart **if** evenly spaced | Speed in cm/s, with uncertain mask alignment |

For every position the speed is the Euclidean length of the three velocity components. Each phase summary reports the arithmetic mean of these lengths and their maximum. These measurements cannot establish a volume flow rate. All peaks, including isolated high values, are retained. The data package applies no smoothing, particle tracing, temporal interpolation or physiological correction.

## Aortic inlet from 4D flow MRI

[Tianai Wang's H-25 model setup](https://doi.org/10.5281/zenodo.14826188), released February 6, 2025 under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), supplies the transient inlet CSV. [Wang et al., 2025, numerical model setup and S1 Fig](https://doi.org/10.1371/journal.pcbi.1012467) describe the volunteer scan and the plane just above the aortic valve. The paper cites the [Zenodo collection](https://doi.org/10.5281/zenodo.14826187) that contains the pinned release. The researchers used MRI-derived velocities as a boundary condition for computational fluid dynamics. Their [related methods paper, pp. 2–3](https://publications.rwth-aachen.de/record/1013923/files/1013923.pdf#page=2) also describes sampling from MRI and interpolation onto a simulation grid. The atlas preserves the deposited input plane. It includes no solver, downstream simulation output or synthetic H-78 case.

`H-25/transient_inlet_profile.csv` defines x and y in millimetres, t in seconds and u, v and w in mm/s. The 48 timestamps contain three repetitions of one 16-sample sequence. The first time, 1.044625 s, lacks the point at (13.28125, 4.6875) mm. Comparing all other coordinates and velocity triples confirms exact repetition. The pipeline selects zero-based time indices 16 through 31 inclusive. This keeps all 4,064 rows of the middle interval from 1.758625 to 2.428 s without filling the gap. The sample interval and 16-frame periodic span of 714 ms follow from the CSV. These are profile times. The three repeats do not establish variation between heartbeats.

The shared x, y grid has 1.5625 mm spacing. Both signs and the original row order come directly from the transient file. The separate initialization files do not supply orientation. The signed mean w gives each sampled position equal weight. The atlas makes no claim about anatomical direction, net flux or stroke volume.

## Volumetric CMR

[Mahta Haghighat Ghahfarokhi's benchmarking dataset](https://doi.org/10.5281/zenodo.23161312), released October 5, 2026 under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), supplies case 20 in `data 1-27.zip`. The two inputs are `Data/data.mat` and `Segmentation ROI/SEG.mat`. The acquisition fields match [Sotelo's documented MATLAB data format](https://github.com/JulioSoteloParraguez/4D-Flow-Matlab-Toolbox/blob/fc66923f809e19f06c9be7b4efae907e2376918c/README.md#L18-L29). That field specification informs the units. The pipeline uses open Python libraries and includes no toolbox code.

- `MR_PCA_RL`, `MR_PCA_AP` and `MR_PCA_FH` contain velocities in cm/s. `VENC` is 135 cm/s. The atlas preserves the signed values. The field names alone do not establish how anatomical axes map onto grid directions. The 3D display uses speed and does not infer vessel identity, diagnosis or a vector direction in patient space.
- `voxel_MR` gives spacing of approximately 2.08333 × 2.08333 × 2 mm. Grid coordinates are zero-based row, column and slice, each multiplied by its spacing. The origin is the first voxel centre. The pipeline restores MATLAB dimension order from HDF5 without an anatomical reflection.
- `heart_rate` gives 88 bpm. Dividing 60,000 ms by 88 and then 20 gives a nominal 34.09 ms per phase. Individual phase timestamps are unavailable. No acquisition at a particular ECG event is inferred.

### What the alignment check establishes

The fixed binary mask is 98 × 98 × 68 while the velocity volume is 96 × 96 × 66. All six outer faces of the mask contain only zeros. We assume that each axis has one padding voxel at each end. Removing this shell preserves every marked voxel. Restoring the shell reproduces the original binary mask exactly. **This verifies the retained labels, while the alignment to the velocity images remains an assumption.**

To test sensitivity, the pipeline considers the 27 possible integer crops that remove two voxels per axis. Eighteen retain all 10,578 labels. Over these 18 placements the highest phase mean speed ranges from 30.07 to 33.49 cm/s. The symmetric crop gives 33.49 cm/s. The choice follows the padding assumption, independent of the speed results. This range describes sensitivity to those offsets only. It cannot establish the correct registration or estimate a confidence interval.

## Rebuild and inspect

Run from the repository root with Python, NumPy, SciPy, h5py, curl and Node.js. The builder downloads three bounded ZIP byte ranges totalling 78,149,014 bytes to `pipeline/.cache/flow/` on first use. It checks their SHA-256 digests and the ZIP member CRCs. The [catalog](../data/catalog/flow.json) records archive identifiers, publisher-provided whole-archive MD5 values, inclusive ranges and hashes of the extracted files. Only the listed ranges were fetched.

```sh
python3 pipeline/build-flow.py
node tests/check-flow.mjs
```

The catalog's payload paths are relative to the repository root. Both phase and point indices start at zero.

| Payload | Representation |
| --- | --- |
| `data/flow/inlet.json` | `xy[j]` contains x and y. `frames[p][j]` contains u, v and w. Pair them with the catalog frame's `timeS` to reconstruct the source row. |
| `data/flow/cmr.f32.gz` | Gzip of little-endian float32 triples. First come all row, column and slice positions in mm. Then come all RL, AP and FH components per phase, in the same point order. For N points, the first component of phase p, point j is at float index `3 * ((p + 1) * N + j)`. |
| `data/flow/cmr-values.f64.gz` | Optional sorted little-endian float64 dictionary of the 1,407 distinct source component values. Each rounds to a unique float32 key, enabling exact recovery of every selected component. |

The largest observed float32 errors are below 0.000008 mm per coordinate, 0.000002 cm/s per component and 0.000003 cm/s for speed. These figures measure storage rounding only. The offline test reconstructs every selected CSV row, the complete padded mask and all 634,680 original CMR component values, compares hashes and recomputes every phase summary from the displayed data. Hashes use little-endian float64 in row order for inlet rows and in phase, point, component order for CMR velocities. The mask uses unsigned bytes in row, column, slice order with slice changing fastest.

## Inspect one location through the cycle

Open [CMR point 517](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/cmr-flow?probe=517&frame=5) or [inlet point 12](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/inlet-flow?probe=12&frame=3). In **Point probe**, select a new point in the field or type its zero-based index. On a phone open **Study settings** to see the probe.

Each bar shows the speed at the same location for one sample, from zero to the highest sampled speed there. **Peak** pauses playback at the first sample attaining this maximum. The button displays a one-based sample number matching the playback counter. The larger chart summarizes the entire region, including points outside the displayed cut.

The probe **CSV** includes all three signed components, speed, velocity unit, position in millimetres, zero-based point and phase, source and license. Inlet time is the deposited profile timestamp. The CMR column contains nominal offsets computed from 88 bpm. Neither the timing nor the bars imply a measured peak between samples. The [browser check](../tests/check-motion.mjs) compares all 36 exported rows for these examples with independently decoded local payloads.
