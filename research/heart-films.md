# Hearts of 15 healthy volunteers

Two views of the [heart page](organ-pages.md) and one quiz use this set. [Fifteen healthy hearts](../app/index.html#/explore/heart/move/volunteers) shows the ventricles of each volunteer in 3D with the MRI film of the same person inside. [Rest and exercise](../app/index.html#/explore/heart/move/exercise) runs three films of one heart side by side in real time.

No cardiologist or radiologist has checked these views.

## Source

Martin Schilling, Martin Uecker and Christina Unterberg-Buchwald, [Zenodo 10639392](https://doi.org/10.5281/zenodo.10639392), version 1.1.0, 9 February 2024, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The [paper](https://doi.org/10.1038/s41598-024-54164-z) by Schilling, Unterberg-Buchwald, Lotz and Uecker, *Scientific Reports* 14, 3754, describes 15 healthy volunteers, 7 men and 8 women, 55 ± 8 years old. They gave written consent, also for publication. The paper compares ways to outline the heart by software. It was not made to define normal values.

| Film | How it was recorded |
|---|---|
| One average beat (cine) | 25 moments, pixels of 1.33 mm, slices 6.6 mm apart. The ECG sorts the data of several beats into one |
| Real time at rest | One picture every 33.28 ms, pixels of 1.6 mm, free breathing |
| Real time during exercise | The same, on an ergometer lying on the back, at a target of 110 beats a minute |
| Real time at the hardest effort | The same, at the hardest effort each person could manage. The authors left three volunteers (5, 11 and 13) without outlines |

## Who drew the outlines

- **The 3D model and the lines of the chart** follow the outlines of the software comDL at all 25 moments.
- **The rings on the chart** are outlines that people corrected at the fullest and at the emptiest moment.
- **The numbers from rest to exercise** come from corrected outlines only.
- **The orange lines on the films** come from another software of the authors, nnU-Net. It marked every picture. The atlas takes the left ventricle only, because the right one is lost in several films made during exercise.

Software and people disagree most when the heart is empty. There the software leaves 5.5 ml more in the left ventricle on average, and 20.6 ml more in volunteer 5. In the right ventricle the gap lies between −6.6 and +25.4 ml. At the fullest moment the left ventricle differs by 2.7 ml at most. The page shows both.

In the slices of the real-time films the software and the corrected outlines overlap well (Dice coefficient, 1 is a perfect match):

| Film | Volunteers | Mean | Lowest mean of one person | Lowest single picture |
|---|---:|---:|---:|---:|
| Rest | 15 | 0.953 | 0.936 | 0.881 |
| Exercise | 15 | 0.939 | 0.917 | 0.718 |
| Hardest effort | 12 | 0.926 | 0.868 | 0.535 |

## What the atlas changed

1. **Slices.** The software often went one slice further towards the atria than the people did. Slices that people left out at the fullest moment are left out at every moment, for each ventricle on its own.
2. **Rings.** Each outline is resampled to 48 places at equal steps. The first place is turned until the ring fits the ring below.
3. **Surface.** The browser joins the rings with a smooth curve through the slices. The first and last ring reach half a slice further, and there the model ends flat. The true tip is round, and the true base is closed by valves. Neither was outlined.
4. **Pictures.** Each film is cropped around the heart and stored as 8-bit WebP. The brightest 0.3% are clipped, and a power of 0.8 lifts the dark parts. The mean error of the compression is below 3 of 255 steps.
5. **Real-time films.** One slice, the middle one of those with a left ventricle, and the first 120 pictures, which is four seconds.
6. **Direction.** The pictures of volunteers 7, 11 and 12 lay on their side and are turned by 90°. In volunteers 7, 8, 11, 12 and 13 the outlines count the slices from the other end than the pictures do. The page shows every heart with the chest wall on the left and the spine on the right.

The part called wall lies between the inner and the outer outline of the left ventricle. The wall of the right ventricle was not outlined. The small muscles inside the chambers count as space.

## Checks

- **Volumes.** The areas inside the corrected outlines times the distance of the slices give back [table 7 of the paper](https://arxiv.org/abs/2311.14049v4) within 0.4 ml. One exception is volunteer 10 during exercise, with 2.4 ml.
- **Surfaces.** Every surface is closed. Its volume stays within 1.5% of the summed outlines, for all 15 volunteers and all 25 moments.
- **Place of the outlines.** Inside the outline the picture has to be brighter than in the wall. In all 15 films the chosen order and direction fit best, better than the other slice order and better than mirrored pictures. All 15 were also looked at one by one.
- **Clock.** The beats in the curves of the real-time films agree with the rates in table 6 within 9 beats a minute in 41 of 42 films. In volunteer 4 at the hardest effort the simple search found only every second beat.

These checks were done by an AI assistant and do not replace a review by an expert.

## What the numbers say

Averages of the 15 volunteers, from the corrected outlines and the rates in table 6:

| | Rest | Exercise |
|---|---:|---:|
| Beats a minute | 66.7 | 112.7 |
| Left ventricle filled | 140.6 ml | 145.9 ml |
| Left ventricle after pumping | 62.1 ml | 55.9 ml |
| Blood with each beat | 78.5 ml | 90.0 ml |
| Blood each minute | 5.1 l | 10.1 l |

The blood each minute is worked out by the atlas as rate times blood with each beat. The paper does not print it. In volunteers 1 and 5 the blood with each beat fell during exercise. Fifteen people cannot say how often that happens.

## Limits

- Fifteen people from one hospital are examples and no reference for health. The bars of healthy adults on the page come from [another study](https://doi.org/10.1186/s12968-020-00683-3).
- The slices are 6.6 mm apart. Details between them are filled in and not measured.
- The cine film shows an average beat. The real-time films show single beats, and breathing moves the heart through the slice. A change of the area can therefore come from breathing too.
- The area in one slice is not the volume of the chamber.
- The authors did not exclude extra beats.
- Sex and age are published for the group and not for each person.

## Rebuild

The archives take 9.06 GB. The images are read as a stream and never unpacked.

```sh
python3 pipeline/fetch-heart-films.py
pipeline/.cache/sio/env/bin/python pipeline/build-heart-films.py shapes
pipeline/.cache/sio/env/bin/python pipeline/build-heart-films.py masks
pipeline/.cache/sio/env/bin/python pipeline/build-heart-films.py films
pipeline/.cache/sio/env/bin/python pipeline/build-heart-films.py list
node tests/check-heart-films.mjs
```
