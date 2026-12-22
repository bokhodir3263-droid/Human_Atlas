# Bundled libraries

Unchanged copies, so the tools and the starter projects work without a package install.

| Folder | Version | License | Used for |
|---|---|---|---|
| `draco/` | Decoder shipped with three.js 0.170.0 | Apache 2.0, [text](draco/LICENSE), The Draco Authors | Reading the compressed models of the atlas |
| `meshoptimizer/` | 0.24.0 | MIT, [text](meshoptimizer/LICENSE.md), Arseny Kapoulkine | Reducing triangles |
| `three/` | 0.170.0 | MIT, [text](three/LICENSE), three.js authors | Copied into starter projects |

`pipeline/build-agent.mjs` copies `draco/` and `three/` from `app/vendor`.
