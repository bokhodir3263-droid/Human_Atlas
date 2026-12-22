# Respiratory CT and contours

Each phase pairs six CT-colored surfaces with their masked grayscale voxels and a smaller thoracic background from the same scan. This is a lung cancer case. The 400 ms playback interval is illustrative.

Hugo, G. D., Weiss, E., Sleeman, W. C., Balik, S., Keall, P. J., Lu, J., & Williamson, J. F. (2016). [Data from 4D Lung Imaging of NSCLC Patients (Version 2)](https://doi.org/10.7937/K9/TCIA.2016.ELN8YGLE) [Data set]. The Cancer Imaging Archive, [4D-Lung](https://www.cancerimagingarchive.net/collection/4d-lung/), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).

The atlas rasterized treatment contours, extracted surfaces, windowed CT intensities and cropped the background. See the [catalog](../catalog/breath-images.json) and [methods, limitations and rebuild](../../research/breath-images.md). Run `python3 pipeline/build-breath-images.py` from the repository root.
