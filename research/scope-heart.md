# An optical view of the beating heart

**Surgical content.** This 4.4-second excerpt shows exposed cardiac tissue, small red spots and reflections from the scope. The atlas should disclose its contents before loading any image. The excerpt has no soundtrack, title cards or preview image.

## What the camera shows

A 30° endoscope looks at the left atrial appendage and adjacent tissue during valve surgery. Extracorporeal circulation had begun and the team had drawn the aorta to one side to expose the appendage. The clip shows pulsating tissue before a measuring instrument enters the view. These conditions can influence the motion. The case cannot establish how an unassisted heart normally moves.

The footage belongs to one person. Its color depends on the scope, illumination and recording. There is no calibration for true surface reflectance, camera pose or scale. The clip cannot supply textures, landmarks or motion for the independent 3D models, and its timing cannot be synchronized to the other cases.

## Source, consent and license

Mathieu N. Suleiman, Ann-Sophie Kaemmerer, Jörg Fechner, Ehab Nooh, Michael Weyand and Christian Heim, [case report and supplementary Video S1](https://doi.org/10.3390/jcm12196325), *Journal of Clinical Medicine* 12(19), 6325, MDPI, September 30, 2023. The [article](https://pmc.ncbi.nlm.nih.gov/articles/PMC10573272/) describes the operative sequence and reports written patient consent for publication. The authors released it under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [publisher's reuse policy](https://www.mdpi.com/openaccess) expressly covers supplementary material. The [PMC record](https://pmc-oa-opendata.s3.amazonaws.com/PMC10573272.1/PMC10573272.1.json) lists the supplementary archive under this open publication. We found no separate rights notice for the selected footage.

The team reviewed all 132 selected frames at reduced size and checked larger samples. We saw no identifying text, faces, tools, active procedure or open wound in this interval. The complete source movie contains other operative scenes. Only this reviewed interval belongs in the atlas. There is no implied endorsement by the authors or publisher.

## Extract and verify

The [catalog](../data/catalog/scope-heart.json) records the archive, member, output and decoded sample checksums. [The builder](../pipeline/build-scope-heart.py) retrieves the 123,118,659-byte PMC supplement into `pipeline/.cache/scope-heart/`, checks its SHA-256 and verifies its sole member. The original recording in the supplement has 5,051 frames. The atlas preserves zero-based frames 696 through 827, starting at 23.2 s and stopping before 27.6 s. Presentation time restarts at zero. At the published rate of 30 frames/s, the 132 output frames occupy exactly 4.4 s. This is playback timing. The camera acquisition rate and cardiac phase are unverified.

Frame 696 depends on earlier compressed frames. The builder decodes first so that the excerpt contains only the selected images. It re-encodes full 1920 × 1080 frames with libx264 High 4.1, CRF 13, the veryfast preset and PSNR tuning. It uses a single encoder thread, disables assembly optimizations, removes source metadata and audio, and strips H.264 supplemental enhancement messages. No resizing, cropping, frame generation, color conversion or contrast adjustment is applied. Both files use 8-bit 4:2:0 with limited-range BT.709 and left chroma siting. The browser's final display conversion can differ by device.

Encoding is lossy. The builder compares all decoded samples of the selected source frames with the corresponding output samples. These results describe the checked build. Signed differences are output minus input. Peak signal-to-noise ratio uses a peak code value of 255.

| Plane | Mean absolute error in codes | Mean signed error in codes | Maximum absolute error | PSNR |
| --- | ---: | ---: | ---: | ---: |
| Luma Y′ | 0.424 | +0.032 | 16 | 50.74 dB |
| Chroma Cb | 0.223 | +0.039 | 12 | 53.67 dB |
| Chroma Cr | 0.239 | +0.031 | 13 | 53.27 dB |

The plotted value is the arithmetic mean of the decoded 8-bit luma codes in the central 32 × 32 pixel square. The top-left pixel of that square is (944, 524) in zero-based image coordinates. The square stays fixed as different tissue crosses it. Reflections, lighting, camera movement and compression also change the trace. It measures image brightness only and cannot establish pulse, displacement, blood flow or cardiac function.

The reference build used Python 3, NumPy, curl, FFmpeg and ffprobe 9.0.2 with libx264 0.165.3222. Repeated local encodes matched byte for byte. Other encoder versions may produce different compressed bytes. Verify the selected frames, color checks and content before accepting any new hashes.

```sh
python3 pipeline/build-scope-heart.py
node tests/check-scope-heart.mjs
```

The Node test works offline and verifies the reviewed artifact, single video track, timestamps, metadata, color flags, frame sizes and trace digest. With FFmpeg present it also checks the decoded pixel digest and recalculates the complete trace using an independent crop.
