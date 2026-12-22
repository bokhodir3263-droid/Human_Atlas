# How the shoulder blade helps the arm rise

[Watch an arm raise](https://bokhodir3263-droid.github.io/Human_Atlas/app/#/organ/shoulder?play=1). The two bones are CT surfaces of a real shoulder. Their positions were recorded 100 times per second with two X-ray video systems.

In this trial the arm reaches **154°** against the torso. At that sample the shoulder joint itself has opened about **108°** or less, and the shoulder blade has turned upward by up to **50°**. The arm cannot rise that far from the joint alone.

## Source

[Aliaj, Henninger, Sulkar and Kolz](https://doi.org/10.5281/zenodo.7542486), CC BY 4.0, published 12 February 2021. Twenty healthy volunteers made five movements. The authors aligned each person's CT bone models with every pair of X-ray images. Skin markers gave the position of the torso. The same laboratory later published an [expanded release](https://doi.org/10.5281/zenodo.10972005) in a new format, which the atlas does not use.

The atlas shows participant **U35_003**, a 24-year-old man, right arm.

| Movement | Samples | Seconds |
|---|---|---|
| Arm raise in the plane of the shoulder blade | 320 | 3.2 |
| Arm raise to the side | 332 | 3.3 |
| Arm raise to the front | 271 | 2.7 |
| Rotation with the arm raised to 90° | 290 | 2.9 |
| Rotation with the arm at the side | 252 | 2.5 |

## Measured and calculated

| Measured by the authors | Calculated for this atlas |
|---|---|
| Position and rotation of both bones, unsmoothed | Arm elevation, shoulder joint elevation and three shoulder blade angles |
| Bone surfaces from CT, smoothed by the authors | Outward turn of the humerus, added up from sample to sample |
| Torso position from skin markers | Height of the humeral head above the socket center |
| Bone axes | Distance between the two bone surfaces near the socket |

- **Arm elevation** is the angle between the long axes of the humerus and the torso. **Shoulder joint elevation** is the angle between the humerus axis and the vertical axis of the shoulder blade.
- **Shoulder blade angles** follow the [International Society of Biomechanics order](https://doi.org/10.1016/j.jbiomech.2004.05.042) Y, X, Z relative to the torso. The recommendation counts upward rotation as negative. The atlas shows it as positive.
- **Outward turn** starts at zero in each trial. It is not an absolute rotation angle.
- **Bone distance** is the shortest distance from each of 525 scapula points within 27 mm of the socket center to the humerus surface. It is stored in steps of 0.05 mm. The gap holds cartilage, so it is not a cartilage thickness, a contact area or a pressure.

The three angles do not add up exactly, because the arm and the shoulder blade do not move in one plane.

## Limits

- One person cannot stand for everyone. The side panel compares arm raises of all 20 participants. It lists every fifth recorded sample up to the highest arm position.
- Skin markers can slide over the ribs, so torso angles carry extra error.
- Muscles, ligaments, cartilage and the collarbone are not part of the recording.
- The display keeps the torso axes of the first sample upright and does not follow later torso movement.
- The scapula surface has one edge shared by more than two triangles at the source. It is kept.

## Rebuild

```sh
uv run pipeline/build-shoulder.py
node pipeline/render-motion-previews.mjs
node tests/check-shoulder.mjs
```

The script checks the archive's MD5 against the Zenodo record. The test rebuilds the angles from the stored poses.
