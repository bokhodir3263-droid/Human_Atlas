# Teaching pages and apps

Use this for lessons, explainers, flash cards and assistants that answer anatomy questions.

```
atlas_create { template: "viewer", out: "/absolute/path/walking-page", ids: ["organ:gait"] }
```

1. `atlas_search` for the structure, then `atlas_get` for the record. Keep its status, source and link.
2. `atlas_evidence` for claims. Check for corrections and open questions before you state one.
3. `atlas_related` for nerves, muscles, cell types and surfaces that share an id.
4. `atlas_export` with `triangles` around 50000 for a model that loads fast on a phone.
5. Show the source beside each fact and "Made with Human Atlas" and the text of `CREDITS.md` on the page.

- Do not turn a gap into a statement. A structure the atlas does not hold can still exist.
- Status words matter. Measured, fitted, simulated, illustrative and draft are different things. Show the word.
- For a quick 3D page use `atlas_create` with template `viewer` and any ids. It brings three.js, a time slider, recorded values, a part list and credits. No internet is needed.
- Offer text for every fact in the 3D view, so that people who cannot see or drag can still learn it.
- This is education. For a question about someone's own body, point to a clinician.
