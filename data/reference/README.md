# HuBMAP evidence tables

Each table comes from one pinned CSV in HRA v2.6, under CC BY 4.0. Find the source citation, DOI, release, input and output SHA-256 in [reference.json](../catalog/reference.json). The [provenance](../PROVENANCE.md) describes reproduction.

Each row begins with its one-based logical CSV record number including the 11 metadata and header records. The remaining integers alternate between a zero-based header position and a zero-based term position. Duplicate column names are preserved. Read ordered pairs with `decode` from `app/js/reference-rows.mjs`. Keep label, identifier, note and reference columns distinct.
