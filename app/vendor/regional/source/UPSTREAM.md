# Live Anatomy Atlas

A free, open-source 3D surgical anatomy web application designed for postgraduate surgical exam revision (UK **MRCS Part A/B**) and medical education.

## Highlights

- **Whole-body 3D viewer (`2,713` structures, `10.37 MB` Draco-compressed GLB):** Progressive two-tier loading (left upper limb loads first at `0.84 MB`, followed by the full body) across **9 layers** (*Bones, Ligaments & joints, Cartilage, Muscles, Arteries, Veins, Nerves, Lymphatics, Organs*) with individual opacity sliders and **96** bone attachment sites (origins in red, insertions in blue).
- **11 region views:** Whole body, Upper limb, Hand, Head & neck, Brain & cranial cavity, Thorax, Abdomen & pelvis, Pelvis & perineum, Back & spine, Lower limb, and Foot. Limbs, hands and feet can be shown on the left, the right or both sides.
- **Bidirectional highlighting & deep-nerve X-ray:** Selecting a muscle illuminates all of its heads and its innervating nerve(s) — rendering deep occluded nerve segments as dashed gold behind muscle tissue. Selecting a nerve illuminates every muscle it supplies.
- **Curated MRCS Facts (`274` structures / `652` facts):** Cross-linked surgical anatomy notes across all regions with dual-innervation support, textbook citations, search by English/Latin name or abbreviation, and shareable URLs.
- **6 Interactive Regional Nerve Maps:** Two-way SVG lesion simulators linked directly to the 3D model for the *Brachial plexus*, *Lumbosacral plexus*, *Cranial nerves (CN I–XII) & sympathetic chain*, *Thoracic mediastinal & wall nerves*, *Abdominopelvic & inguinal nerves*, and *Spinal cord tracts & cauda equina*.
- **4-Mode MRCS Quiz (`73` questions):** *Find it* (click directly on the 3D body), *Name it* (spot test with autocomplete), *Link it* (anatomical relationships), and *Clinical vignettes*, filterable by Region, Mode, and Structure Type.
- **100% client-side, zero API keys:** Static Vite + React + Three.js build requiring no backend or paid APIs.

## Local Development

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173/`.

## Production Build

```bash
npm run build
```

Production builds default to `base: '/live-anatomy-atlas/'` in `vite.config.ts` (overrideable via `VITE_BASE_PATH`). All GLB models and Draco decoders resolve dynamically via `import.meta.env.BASE_URL`, and `vercel.json` includes immutable cache headers for `/models/` and `/draco/`.

## Licences & Attribution

- Application code: **GPL-3.0-or-later** (see `LICENSE`).
- 3D models: **Z-Anatomy** (**CC BY-SA 4.0**; inner ear meshes **CC BY-NC-SA 4.0**, kidney meshes **CC BY-NC 4.0**) and **BodyParts3D** (DBCLS) — see `LICENSES/CREDITS.md`.
- The code may be used commercially under the GPL. The inner ear and kidney meshes may not, so remove or replace them before any commercial use of the whole atlas.
- For education only, not for clinical decision-making.
