# 0013 · Heal the CMS file cache before it starts

- Status: Accepted
- Date: 2026-12-15

## Context

Sveltia keeps every repository file in an IndexedDB cache (`file-cache`), keyed by path, and
restores a file from it for as long as its Git sha does not change. Which files it downloads the
text of depends on the config it loaded: a path the config does not map to an entry is an asset,
and assets are cached with no text.

The config is served by dev, which rebuilds a couple of minutes after `main` changes. A browser
that opens the CMS in between can see a new content file (`ajustes/proyectos.yml`, #110) with the
old config, cache it as an asset, and keep restoring that empty copy afterwards: the editor shows
the list empty, or the console says «could not be read», until the file changes or someone
clears the site data. It happened twice on 2026-12-15.

## Decision

`public/admin/index.html` runs a small script before it loads Sveltia. In every existing
`github:*` database it deletes the cached text files (`.yml`, `.md`, `.json`, `.toml`) that have
no text, and, when it deleted any, the `last_commit_hash` meta key, so Sveltia fetches the file
list again and downloads those files. Errors are logged and never stop the CMS from loading; the
check gives up after 2 s.

## Consequences

- A poisoned cache heals on the next reload, with no action from the editors.
- It relies on Sveltia's cache layout (store and key names, the `text` field). If a release
  changes it, the script finds nothing to delete and the CMS behaves as before.
- The few minutes between a config merge and the dev rebuild can still show a stale screen; a
  reload after the rebuild fixes it.
