# A right main bronchus during breathing

**Clinical content.** This color bronchoscopy shows a five-month-old infant with tracheobronchomalacia and hypophosphatasia. The right main bronchus is open during inspiration and almost closes during expiration. This is a case of abnormal airway narrowing in a child who required respiratory support. It cannot represent healthy breathing, a typical infant or movement of the entire lung.

## Evidence and permission

Raja Padidela et al., [*Characterization of tracheobronchomalacia in infants with hypophosphatasia*](https://doi.org/10.1186/s13023-020-01483-9), Orphanet Journal of Rare Diseases 15, 204, August 6, 2020. The [case description and Figure 3](https://link.springer.com/article/10.1186/s13023-020-01483-9#Fig3) identify the airway, age and respiratory phases. The authors identify [Additional file 1](https://pmc-oa-opendata.s3.amazonaws.com/PMC7407429.1/13023_2020_1483_MOESM1_ESM.mp4) as the source video.

The article's consent section reports publication consent for all cases, obtained separately for the two cases outside the clinical trials. The publisher's rights section and [article XML](https://pmc-oa-opendata.s3.amazonaws.com/PMC7407429.1/PMC7407429.1.xml) specify [Creative Commons Attribution 4.0](https://creativecommons.org/licenses/by/4.0/). No separate restriction was found for the original supplement. The [PMC index](https://pmc-oa-opendata.s3.amazonaws.com/PMC7407429.1/PMC7407429.1.json) leaves its short license field empty. The explicit article license provides the rights information.

All 481 frames were reviewed in reduced-size contact sheets. The video shows a circular internal scope view against black. No faces, names, instruments, overlays or external procedures were visible. The atlas should explain the clinical content before displaying footage. No audio track, patient record or identifying overlay accompanies the clip.

## Connecting the movie to Figure 3

The authors label [Figure 3a and 3b](https://pmc-oa-opendata.s3.amazonaws.com/PMC7407429.1/13023_2020_1483_Fig3_HTML.jpg) but give no frame numbers. The following **closest image matches** use zero-based indices and elapsed time in the published movie. Only the phase labels come from the authors. The atlas computed the candidate frames.

| Panel | Authors' observation | Best frame | Playback time | Correlation | Next frame by score | Next score | Grayscale RMSE |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 3a | Inspiration | 305 | 12.708 s | 0.999359 | 313 | 0.997820 | 1.851 |
| 3b | Expiration | 266 | 11.083 s | 0.998618 | 265 | 0.998426 | 2.756 |

The table describes image similarity. Correlation is independent of a linear brightness change. It does not measure a probability, time error or airway caliber. The two panels appear in the opposite order in the movie. The next candidate for 3b is only one frame away, 41.7 ms at the playback rate. A fixed one-pixel vertical shift can change which adjacent image ranks first. The display should treat both matches as approximate. The publication supplies no independent timestamps or measured respiratory cycle boundaries.

### Matching method

1. Decode the [pinned figure](../data/catalog/airway.json) to grayscale. Extract 208 × 190 comparison windows beginning at (74, 20) and (431, 20) in the 709 × 231 journal JPEG. For each panel, also allow integer offsets of up to three pixels in either direction. This tests 49 positions.
2. For comparison only, use the video field beginning at (430, 136), width 432 and height 442. Average the corresponding pixel areas into a 208 × 190 image. This maps the field to the printed panels' aspect ratio. The atlas video retains all source pixels.
3. Within each window use pixels where `((x−104)/104)² + ((y−95)/95)² < 0.76`. This keeps 23,581 interior pixels and excludes the scope border and figure letters. Rank all 481 video frames by their highest normalized cross-correlation over the 49 offsets. Both best frames use zero shift.
4. Repeat with the smaller cutoff 0.60. Check spatial detail separately by correlating `2I(x,y) − I(x−4,y) − I(x,y−4)` within the original mask. Both tests select the same frames. The detail correlations are 0.948802 for 3a and 0.962000 for 3b.
5. Fit a brightness gain and offset between the winning frame and its panel. Compute root mean square error over the same interior in 8-bit grayscale codes. This fit describes the residual difference only. The display applies no fitted adjustment.

## Image trace and playback

The trace is the mean of decoded 8-bit luma codes in a fixed 32 × 32 pixel square starting at (630, 344), measured in the full 1280 × 720 image from its upper left. The display can fit the optical field using the square starting at (406, 120) with 480-pixel sides. Across all frames, the largest observed luma code outside this square is 18, close to the video black level of 16.

Camera position, illumination, reflections, tissue motion and compression affect brightness. There is no calibrated depth, airway area measurement, flow trace or registration to the 3D lung models. The 24 frames/s are the file's playback rate. The camera acquisition rate and the timing of ventilator support relative to frames remain unknown.

## Reproduction

The [builder](../pipeline/build-airway.py) requires Python 3, NumPy, curl, FFmpeg and ffprobe. It verifies the SHA-256 digests of the MP4 and JPEG before use and keeps the originals in `pipeline/.cache/airway/`. Only the repackaged MP4 and the derived catalog are distributed. The figure stays in the local build cache.

```sh
python3 pipeline/build-airway.py
node tests/check-airway.mjs
```

The H.264 stream is copied without re-encoding. Source metadata and supplemental H.264 messages are removed and the movie index is placed first for playback. The original and delivered streams have the same SHA-256 over all decoded 8-bit 4:2:0 samples, in presentation order. The [offline test](../tests/check-airway.mjs) checks the file, single video track, color flags, timestamps and trace digest. With FFmpeg installed it also verifies the decoded pixels and the full luma trace. If the figure is cached, a separate fixed-window search reproduces the closest images and errors.
