# Data analysis

Use this for tables, statistics and knowledge graphs.

- `atlas_coverage` lists the tables, their versions and what is missing.
- `atlas_search` with `kind: "row"` finds rows. `atlas_get` returns one with its table, version, row number and DOI.
- `atlas_gaps` finds names without a standard id or without a matching surface.
- `atlas_signals` returns samples with time, unit and method. Ask for one frame or read a page.
- `atlas_atoms` returns coordinates and measures distances in ten protein structures.

Join on ontology ids such as UBERON, FMA and CL. A shared id means the same concept. It does not mean the same person or place.

- Write the version and row of every value into your output.
- Count people, not rows. Many tables repeat one study.
- Most recordings come from one participant. They show what one person did. They give no mean, no spread and no normal range.
- `atlas.json` in an export gives size, volume and triangle count for each surface.
