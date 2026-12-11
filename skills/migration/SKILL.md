---
name: pixi-vn-migration
description: Use when upgrading an existing @drincs/pixi-vn project to a newer version, or when a runtime/type error matches a known breaking change. Index of every breaking change between versions, with one file of before/after code per version.
---

# Pixi'VN Migration guide

Official docs: [pixi-vn.com/faq/migration](https://pixi-vn.com/faq/migration). That page also covers
the separate `nqtr` and `pixi-vn-ink` packages — this skill only covers the core `@drincs/pixi-vn`
package (the `## pixi-vn` section of that page), since that's what this skill set documents.

## When to use this skill

Use this skill whenever a task is "upgrade this project's `@drincs/pixi-vn` from version X to the
latest", or a developer hits an error that looks like a removed/renamed API.

1. Check the currently installed version first: the `package.json` dependency, or
   `PIXIVN_VERSION`/`GameState.pixivn_version` at runtime (see `pixi-vn`).
2. In the table below, read **only** the files whose target version is newer than the installed one
   and not newer than the target — most of these changes don't apply unless a project is crossing
   that specific boundary. Apply them from the oldest to the newest.
3. Versions not listed have no breaking changes.

## Breaking changes by version

Each file is in this skill folder and contains the before/after code for that upgrade.

| Upgrading to | What changed | File |
| --- | --- | --- |
| v1.10.4 | The Anime.js engine works in seconds: raw `animate`/`createTimeline`/`timeline` take seconds instead of milliseconds; `canvas.animate(alias, keyframes, options)` deprecated in favor of one object `{ ...keyframes, ...options }`, which returns the controls of the animation instead of the ticker id; the sequence form deprecated in favor of `canvas.timeline`; entrance transitions take `({ alias, component }, props, priority)` | [`v1.10.4.md`](v1.10.4.md) |
| v1.10.0 | `canvas.animate`, transitions and effects on Anime.js: renamed options and eases (times still in seconds), `animejs` peer dependency; deprecated flat aliases removed (`narration`, `storage`, `sound`, `canvas` layers/tickers, flat transitions, `tickers.addSequence`, Vite `POST` endpoints) — saves still load | [`v1.10.0.md`](v1.10.0.md) |
| v1.9.4 | Canvas transitions/effects moved into the `transitions`/`effects` namespaces; `canvas.tickers` → top-level `tickers` | [`v1.9.4.md`](v1.9.4.md) |
| v1.9.0 | Long-deprecated APIs removed; manager APIs reorganized into namespaces | [`v1.9.0.md`](v1.9.0.md) |
| v1.8.0 | Tone.js audio engine | [`v1.8.0.md`](v1.8.0.md) |
| v1.7.0 | Template integration cleanup | [`v1.7.0.md`](v1.7.0.md) |
| v1.6.0 | Sound module rewrite, `Game.start`, storage key convention, `addOnError` | [`v1.6.0.md`](v1.6.0.md) |
| v1.5.0 | `pixi.js` external, canvas resize CSS | [`v1.5.0.md`](v1.5.0.md) |
| v1.4.0 | `stepHistory.back()` takes props, not a navigate function | [`v1.4.0.md`](v1.4.0.md) |
| v1.3.0 | `canvas.animate` replaces ticker presets | [`v1.3.0.md`](v1.3.0.md) |
| v1.0 | The modular rewrite (from v0.10.x) | [`v1.0.md`](v1.0.md) |

Newer releases without breaking changes may still add optional APIs worth adopting, e.g. v1.9.10
validates saves loaded after a game update and adds `migrateGameState` for renamed ids — see
`pixi-vn-saves`. That is about migrating the **player's save files** between versions of a game, not
the project's code between versions of Pixi'VN.

## Related skills

- pixi-vn — current `Game` API, project setup.
- pixi-vn-saves — current save/load flow (`Game.exportGameState`/`restoreGameState`) and save-file migration.
- pixi-vn-history — current `stepHistory` API.
- pixi-vn-sound — current sound/channel/media API.
- pixi-vn-canvas — current transition/animation API.
- pixi-vn-storage — current storage API and key-naming convention.
