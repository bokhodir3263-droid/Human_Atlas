# Intracranial MRI

These 193 meshes and their section samples come from one human T1-weighted MRI. FreeSurfer assigned the labels automatically. They include cortical regions, fluid spaces, unassigned samples and intensity categories. The background is zero outside these labels.

Adapted from Sebastien Tourbier and Patric Hagmann, CHUV, [Sample Multi-Modal BIDS dataset v2.1](https://doi.org/10.5281/zenodo.5790821), 2021, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The atlas selected intracranial samples from the processed MRI, reoriented the grid, converted masks to meshes and attached the corresponding grayscale samples.

Run `python3 pipeline/build-brain-mri.py` from the repository root. The [catalog](../catalog/brain-mri.json) contains file hashes. See the [research note](../../research/brain-mri.md) for methods, limits and verification.
