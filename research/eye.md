# Focusing light through a human eye

Open the [eye](../app/#/organ/eye) and change the focus setting. With **Follow lens** selected, a near-axis pair of rays meets at the model retina. Keep **Near** selected while moving the slider toward distance vision. This projects the intersection behind the retina. **Far** does the reverse when the lens is set for a near object.

## Evidence and limits

The four parts come from the human branch of Geoffrey Karl Aguirre’s [gkaModelEye](https://github.com/gkaguirrelab/gkaModelEye/tree/15cabea5e050c5cded9a31bed64b9e66e74c2f93), revision `15cabea5e050c5cded9a31bed64b9e66e74c2f93`, [MIT](../data/eye/LICENSE.md). The [peer-reviewed 2019 paper](https://doi.org/10.1038/s41598-019-45827-3) describes the entrance pupil model. The exact lens equations and gradient steps are taken from the pinned software. This JavaScript adaptation and its focus calibration have no independent clinical validation.

| Component | Evidence | Limit |
|---|---|---|
| Cornea, iris, crystalline lens, retina | Analytic optical surfaces from the human model | The model represents a right eye at age 18 with zero spherical ametropia. It omits the sclera, uvea outside the iris, optic nerve, lids, extraocular muscles and neural processing. |
| Lens shape and focus | Computed for 17 object distances from infinity to 25 cm | Quasi-static settings. Playback speed is illustrative. The solver does not simulate the ciliary muscle, neural control, accommodation lag or reaction time. |
| Aperture | Two presets from the upstream examples, expressed as the diameter of a circle of equal area | Illustrative change from 6 to 5 mm. The displayed pupil is the physical stop. The pupil seen through the cornea has a different apparent size. |
| Iris appearance | [Ylem, 030608 Pupil.jpg](https://commons.wikimedia.org/wiki/File:030608_Pupil.jpg), 21 March 2008, released into the public domain | An independent photograph. No eye parameters, histology, muscle deformation or individual identity are inferred from it. All other surface colours are display choices. |

The parameter sweep decreases the preset diameter by 0.25 mm per dioptre. [Kooijman et al. (2021), introduction](https://doi.org/10.1016/j.biopsycho.2021.108046), report a 0.25–0.4 mm per dioptre range in prior young-adult studies. This gives context for the direction and scale of the demonstration. Apparent pupil measurements, physical iris diameter, accommodative demand and measured response cannot be interchanged. No participant data or fitted relationship from those studies enters the renderer.

## Reproduction and coordinates

Run these from the repository root. The first build needs network access for pinned inputs. The bundled viewer and catalogue test are offline.

```sh
npm ci --prefix pipeline
node pipeline/build-eye.mjs
node tests/check-eye.mjs
```

[The builder](../pipeline/build-eye.mjs) fetches source files into `pipeline/.cache/eye/`, verifies their SHA-256 hashes, reads the fitted stop coefficients in the pinned MATLAB file, then evaluates a JavaScript transcription of the optical equations. [The catalogue](../data/catalog/eye.json) records each input path relative to the source revision, its checksum, the independent photo URL and checksum, the surface transformations and each GLB checksum. The MIT notice is copied unchanged from the pinned LICENSE. The original JPEG is bundled once at `data/eye/iris.jpg`. No MATLAB runtime or remote service is required.

- **Geometry** uses mm internally. Positive depth runs from the anterior corneal vertex toward the retinal pole at 23.58 mm. GLBs are in metres, centred on half the axial length, with superior along +Y and anterior along +Z. The 2-D cross-section is horizontal. Each part’s node name is its source component name with the prefix `eye-`.
- **Boundaries** use the anterior and posterior corneal surfaces within the 5.55 mm iris radius, the two lens surfaces within a 5 mm radius, and the retinal ellipsoid from 7 mm depth. Both cornea and lens have a short display wall connecting the outer edges of their sampled surfaces. Those walls serve only to show the cut edge. Ray tracing ignores them. The iris and retinal surfaces carry no inferred tissue thickness.
- **Sampling** uses 96 angular divisions, 24 radial divisions on each corneal and lenticular face, 12 radial divisions on the iris and 48 meridional divisions on the retina. The iris uses the equal-area ellipse with the fitted eccentricity and the right-eye orientation from the model. Draco encodes 18-bit positions and 14-bit texture coordinates. The viewer computes lighting normals.
- **Photographic texture** uses polar coordinates centred at pixel (1172, 774) in the 2304 × 1629 source. The inner sampling radius is 135 pixels. The outer radius varies between 200 and 400 pixels to exclude the strongest light reflection. The original photograph retains the reflected highlights and nonuniform lighting. The annulus is remapped to each aperture. It illustrates appearance only.
- **Optics** use the visible-light coefficients at 555 nm in air, tears, cornea, aqueous, lens edge, lens core and vitreous. The solver intersects each surface and applies Snell’s law, with 21 refractive-index steps on each side of the lens. It solves the Navarro shape parameter by bisection for symmetric rays crossing the corneal vertex plane at ±0.25 mm. That shape parameter is distinct from the requested object vergence. Our reference for object distance is the corneal vertex, whereas upstream calibration uses a principal point. Zero demand corresponds to an object at infinity and is encoded as `targetMm: null`.
- **Display** uses the same sampled lens profiles as the 3-D model, with extra rays at ±0.95 and ±1.75 mm. The small diagram shows every fourth internal step plus the boundary intersections. All steps enter the solution. A positive axial offset is a projected intersection beyond the retina. A negative offset is an intersection before it. The offset describes this pair of rays in one meridian, with no conversion to refractive error, visual acuity or a prescription.

## Verification

The build decodes every GLB, verifies triangle counts, checks directed edge closure for the lens and cornea, and confirms the expected iris and retinal rims. It rejects backward rays, failed surface intersections, rays blocked by the aperture and out-of-bounds lens profiles.

[The offline test](../tests/check-eye.mjs) checks the source registry, licensing, hashes, tree routes, geometry extents, aperture clearance and 51 ray bundles. It independently recomputes the last ray segment’s crossing and checks the endpoint against the ellipsoid. In this model, a 25 cm object and a lens set at infinity give a projected crossing 1.45 mm behind the retinal pole. A distant object and a lens set for 25 cm give a crossing 1.25 mm in front of it. Those numbers verify this implementation only.
