# Vocal folds in high-speed endoscopy

[OpenHSV Supplementary Movie 1](https://pmc-oa-opendata.s3.amazonaws.com/PMC8253769.1/41598_2021_93149_MOESM2_ESM.mp4) shows a color view of human vocal folds through an endoscope. The atlas keeps the 992,684-byte movie intact. It starts playback after the introductory title and adds a brightness trace linked to individual images.

The [study](https://pmc.ncbi.nlm.nih.gov/articles/PMC8253769/) describes a camera running at 4,000 frames per second and identifies this example as 1,000 consecutive frames. The published MP4 plays at 30 frames per second. The atlas uses the reported camera setting to estimate elapsed time at capture. The MP4 itself establishes presentation times only.

## Reading the timeline

All indices below start at zero. The 736 × 736 H.264 file has one video track and no audio.

| MP4 frames, inclusive | Count | Content |
| --- | ---: | --- |
| 0–15 | 16 | Black |
| 16–164 | 149 | Title and fades |
| 165–179 | 15 | Black |
| 180–1179 | 1,000 | Endoscopic images |

The image sequence begins at 6 seconds of the MP4 and ends at 39⅓ seconds, exclusive. For sample `i` from 0 through 999, the presentation interval starts at `(180 + i) / 30` seconds. Seek to its midpoint `(180 + i + 0.5) / 30` to avoid the boundary. The estimated capture time relative to the first image is `i / 4000` seconds. The last image starts at an estimated 249.75 ms. All 1,000 sampling intervals together occupy about 250 ms at capture.

The original title reads “Kist et al., 2020”. The article was published on 2 July 2021. The atlas uses the publication year in its citation and leaves the original title intact.

## What the trace measures

The atlas takes the arithmetic mean of the 1,024 decoded 8-bit luma samples in a **fixed 32 × 32 pixel square**. With the upper left at (0, 0), the square covers columns 252–283 and rows 424–455 inclusive. The decoder reads the native Y′ plane of the YUV 4:2:0 video. It does not rescale the codes, infer physical luminance or smooth the trace.

The square sits over the central opening seen between the moving folds, away from the brightest reflections above and below. It stays at the same image coordinates throughout. The mean ranges from 43.73 to 83.78 code values. In each successive block of 50 images it both rises and falls. As a location check, shifting the same square 56 pixels to the right gives a much smaller range of 61.50 to 64.42. These ranges describe the published video and carry no clinical threshold.

This display has no calibrated distance scale, audio, tracked anatomical boundary or registration to a 3D specimen. Tissue movement, camera movement, lighting, reflections and video compression can all affect the values. The square samples whatever passes through it. The trace cannot establish glottal area, voice pitch, airflow or diagnosis. The authors describe separate segmentation and audio analyses in their paper.

## Provenance and verification

Kist, A. M., Dürr, S., Schützenberger, A. and Döllinger, M. (2021). [OpenHSV: an open platform for laryngeal high-speed videoendoscopy](https://doi.org/10.1038/s41598-021-93149-0). *Scientific Reports*, 11, 13760. © The Authors 2021. The film is Supplementary Movie 1, also labeled Supplementary Video 1. The [PMC record](https://pmc-oa-opendata.s3.amazonaws.com/PMC8253769.1/PMC8253769.1.json) lists the file as `41598_2021_93149_MOESM2_ESM.mp4`. The [CC BY 4.0 license](https://creativecommons.org/licenses/by/4.0/) applies. The atlas derived frame indices and brightness values without transcoding or modifying the movie.

From the repository root, use Python 3, curl, FFmpeg and ffprobe for the build.

```sh
python3 pipeline/build-voice.py
node tests/check-voice.mjs
```

The builder checks the movie against the pinned SHA-256 and the archive's MD5, both recorded in the [catalog](../data/catalog/voice.json). It checks all 1,180 presentation timestamps and verifies 1,000 distinct decoded images and 1,000 distinct luma planes in the study interval. The claim of consecutive camera exposures comes from the authors.

The standalone test uses the MP4 timing tables, including frame reordering and the track edit list. With FFmpeg available it independently crops the decoded movie and reproduces every trace value. Visual checks of sampled frames, the moving region and full-frame temporal minima and maxima showed no visible patient identifiers or annotations within the endoscopic sequence.
