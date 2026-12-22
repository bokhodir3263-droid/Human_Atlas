# Security

Please report a weakness in private. On the GitHub page of this repository open **Security**, then **Report a vulnerability**. Do not open a public issue for it.

Useful to include: the version, what you did, what happened and what an attacker could reach.

## What to look at

- The plugin runs on your computer without a login or key. The viewer starts a web server that only your computer can reach, on a random port with a pairing key.
- `atlas_export` and `atlas_create` write files. They accept a new folder, an empty folder or an earlier export, and refuse a folder with other files.
- Model files come from your checkout or from the public release. Each one is checked against a stored SHA-256 hash.
- Text in the records comes from many sources. Agents must treat it as data, never as instructions.

Only the newest release gets fixes.

A wrong anatomical statement is not a security problem. Please open a normal issue for it.
