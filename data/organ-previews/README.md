# Organ previews

The [renderer](../../pipeline/render-organ-previews.mjs) generates eleven transparent 240 × 240 WebP previews in Chrome from the [recorded sources](../catalog/organ-previews.json). They are thumbnails for navigation. Follow the [credits and licences](../../ATTRIBUTION.md#isolated-organs-and-cardiac-studies) of VOXEL-MAN, Duke CVIT, Duetschler et al., Aguirre, Ylem, Galazis et al. and Hugo et al.. GPU and browser versions can affect encoded bytes.

The [motion preview catalog](../catalog/motion-previews.json) records rendered studies. Regenerate with `node pipeline/render-motion-previews.mjs`. Each derivative follows its [source terms](../../ATTRIBUTION.md#motion-and-flow).

The static CT uses all 109 surface digests in source order as its preview input. The running and squat images use independent model geometries. No opt-in recording is used for a thumbnail.
