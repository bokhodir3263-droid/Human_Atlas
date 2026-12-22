# A pupil responding to light

The first light label begins **5.015 seconds** into the recording. The camera's pupil detector estimates **1,381 pixels** of area at that sample. About **0.89 seconds** later, its estimate reaches **759 pixels**, the lowest value in that trial. The light label has already ended. Move between these positions to compare the stimulus and the response.

These are two observations from one recording. The interval describes the time between a software label and a sampled minimum. It cannot establish the instant that light reached the eye or the latency of the reflex.

## What was recorded

[Vecchieschi, Ingenito, Benedetto and Mazziotti (2026)](https://doi.org/10.3758/s13428-026-03157-z) evaluated a wearable eye camera in several experiments. In the single-camera pupillary light reflex experiment, one participant viewed a fixation target on a dark screen. The study used a five-second preparation period and a half-second square light target, repeated ten times per run. The paper describes four runs with different stimulus luminances.

This example keeps **all 1,200 rows of one run**, `data/single_plr/05.csv`, from the [MEYELens dataset](https://doi.org/10.5281/zenodo.18429496). We selected a run with ten complete, equally sized blocks of ten light labels, no zero-area samples and no timestamp interval longer than 69 ms. The paper does not supply a verified mapping between this filename and the physical luminance values, so the atlas omits the intensity. The trial cannot be used to compare light doses or infer normal ranges.

The [paper's methods](https://link.springer.com/article/10.3758/s13428-026-03157-z) describe [MEYE](https://doi.org/10.1523/ENEURO.0122-21.2021) segmentation and per-frame area estimates. The [authors' implementation](https://github.com/raffaelemazziotti/MEYElens/blob/cf736f23c72aaa6ad147cfc553912c52e4beb4f5/meyelens/meye.py#L163-L168) counts nonzero image pixels in the resized pupil mask. We interpret `pupilSize` as **apparent area in square pixels**. A circular symbol encodes this quantity with radius proportional to the square root of the reported count. It cannot reproduce the recorded pupil outline or imply a physical diameter in millimetres. Gaze, camera position and segmentation can all affect apparent area.

This recording has its own timeline. It supplies no image texture, focus distance, retinal signal or lens geometry for the separate [optical eye demonstration](eye.md).

## Source fields and time

| Export | Source | Interpretation |
|---|---|---|
| `clock` | `timestamp` | Elapsed seconds after subtracting the first timestamp in decimal arithmetic. |
| Array position | `frame_index` and `frameN` | The zero-based row index and that index plus one, checked in sequence. |
| `area` | `pupilSize` | MEYE's estimated pupil area, 687–1,606 px². |
| `flash` | `color` | One during a light label and zero otherwise. The initial zero samples are `pretrial`. Subsequent zeros are `posttrial`. |
| `flashes` | `signal` and `color` | The pretrial code is −1. Source trials 0–9 appear as 1–10 for readers. Sample indices `first` and `last` are inclusive. Time `end` belongs to the first subsequent unmarked sample. |
| `eye`, `blink` | `eyeProb`, `blinkProb` | The two numerical classifier scores exactly as exported, without a new decision threshold. |

The paper reports a nominal limit of 20 Hz. The intervals in this table range from 30.238 to 68.654 ms. The first-to-last elapsed time is **59.9608642 s**. Use the relative clock for scrubbing and plotting. Timer precision does not establish physiological timing accuracy. The source marks the flashes in software. The interface can indicate the labels without showing actual bright flashes.

The paper describes blink removal and linear interpolation in its analysis. These CSV rows carry no binary blink or correction-history flags. The smallest eye score was 0.9995368. The highest blink score was 0.04199576. In every row the eye score exceeded the blink score. Both results describe the detector output. They cannot exclude blinks or other tracking errors. The builder preserves every exported area and both detector scores without adding smoothing, filtering, interpolation or removal.

## Rights and privacy

The [data record](https://zenodo.org/records/18429496) credits Giacomo Vecchieschi, Raffaele Mazziotti, Alessandro Benedetto and Letizia Ingenito. Zenodo published the dataset under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The catalogue identifies the selected file, changes and source digests. The paper credits the same authors in a different order.

The study reports participant consent to take part and author consent to publish the manuscript. It does not establish permission to republish identifiable eye photographs. The atlas includes only numerical pupil observations, relative timing and stimulus labels. It omits participant details, media, original timestamps and camera-plane coordinates. The original CSV stays in memory only during the build.

## Verification

Run `python3 pipeline/build-pupil.py` with Python 3.10 or later. The [builder](../pipeline/build-pupil.py) reads only bytes 2,570,975,486 through 2,571,025,496 of the 2,571,461,634-byte archive. It verifies the HTTP range, SHA-256, ZIP header, member name, deflate boundaries and the extracted 214,928-byte CSV's SHA-256. The [catalogue](../data/catalog/pupil.json) also records Zenodo's published MD5 for the complete archive. The builder directly verifies only the selected range and member.

Run `node tests/check-pupil.mjs` offline to check every exported signal, clock intervals, all ten stimulus transitions, detector score ranges, source identity and selected source values.
