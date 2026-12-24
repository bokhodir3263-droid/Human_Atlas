# Hearts of 15 healthy volunteers on MRI

[Schilling, Uecker and Unterberg-Buchwald, 2024](https://doi.org/10.5281/zenodo.10639392), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The atlas cropped, resampled and compressed these files. The authors do not endorse the changes.

| File | Content |
|---|---|
| `volNN-rings.gz` | Outlines at 25 moments of one beat: 48 places on each ring, 16-bit whole numbers in 0.01 mm, ordered by moment, outline (inside of the left ventricle, outside of its wall, right ventricle), slice and place |
| `volNN-film.webp` | The film around the heart, put together from several beats with the help of the ECG. One row for each slice, one column for each moment, 120 pixels of 1.33 mm |
| `volNN-rest.webp`, `-exercise.webp`, `-most.webp` | One slice in real time over four seconds, 15 pictures in a row, 100 pixels of 1.6 mm |
| `volNN-…-left.gz` | The left ventricle in those pictures as the software of the authors marked it, one byte for each pixel |

[The builder](../../pipeline/build-heart-films.py) writes these files and [their catalog](../catalog/heart-films.json). See [the methods, checks and limits](../../research/heart-films.md).
