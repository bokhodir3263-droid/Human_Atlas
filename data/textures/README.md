# VOXEL-MAN colour volumes

[Höhne et al., SIO v1](https://doi.org/10.5281/zenodo.15882019), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). These files preserve the original RGB samples for every retained label.
[The builder](../../pipeline/build-textures.py) produces one compressed volume per model and [its manifest](../catalog/textures.json).
See [the methods, limitations and full credit](../../research/textures.md).

Each companion `-ct.gz` file contains the source 8-bit grayscale frozen CT at the same masked voxels. The original labels and CT lack a calibrated HU conversion here. Both image modalities retain the same credit and license.
