# Make a public version

For the owner of the repository. Nothing here runs by itself.

## 1. Clean copy

The public repository starts with one commit, without the earlier drafts.

```sh
node pipeline/make-public-copy.mjs --out ../human-atlas-public --author "Name <id+login@users.noreply.github.com>"
```

GitHub shows your no-reply address under **Settings**, **Emails**. The script copies committed files only, moves links from old commits to `main`, and stops if it finds a home folder, a personal address, a key, a broken link or a file over 50 MB.

## 2. Repository

The links in the documents and the download address in the plugin use the name `Human_Atlas`. Rename the private repository first, for example to `Human_Atlas_archive`, then create a new public repository with the old name and push `main` and the tag. GitHub ends the redirect of the old name when the new repository takes it.

Then switch on **Settings**, **Security**, **Private vulnerability reporting**. `SECURITY.md` points there.

The tag must be `v` and the plugin version. `atlas_export` downloads model files from that tag when no checkout is present.

## 3. Packages

```sh
npm publish ./plugins/human-atlas/share-alike --access public
npm publish ./plugins/human-atlas --access public
```

After that, `npx human-atlas guide` works on any computer with Node.js 18, and an MCP client can start `npx -y human-atlas mcp`.

`plugins/human-atlas/server.json` is ready for the [MCP Registry](https://github.com/modelcontextprotocol/registry). Its name must match the GitHub login that publishes it.

## 4. For the next version

1. Raise the version in the three plugin manifests, both `package.json` files, `server.json` and `CITATION.cff`. `tests/check-kit.mjs` stops if they differ.
2. Run `node pipeline/build-agent.mjs` and the checks in [CONTRIBUTING.md](../CONTRIBUTING.md).
3. Install the plugin in a fresh Claude Code and Codex profile and run [`tests/check-installed.mjs`](agents.md#install-in-codex).
4. Tag, push and publish.
