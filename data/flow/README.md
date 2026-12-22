# Blood velocity samples

These two independent datasets are licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

- `inlet.json` holds aortic inlet samples from [Tianai Wang, H-25](https://doi.org/10.5281/zenodo.14826188).
- `cmr.f32.gz` holds velocity components in a fixed region from [Mahta Haghighat Ghahfarokhi, case 20](https://doi.org/10.5281/zenodo.23161312). The assumed mask offset is unverified. `cmr-values.f64.gz` recovers the original precision for auditing.

Rebuild with [build-flow.py](../../pipeline/build-flow.py) and check with `node tests/check-flow.mjs`. See the [catalog](../catalog/flow.json) for checksums and [research notes](../../research/flow.md) for methods, changes and limits.
