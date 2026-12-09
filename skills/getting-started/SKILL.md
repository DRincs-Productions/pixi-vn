---
name: pixi-vn
description: Index and entry point of the Pixi'VN skill set — start here for any task on a @drincs/pixi-vn project, then follow the skill map to the right skill (narration, canvas, characters, assets, sound, storage, saves, history, ui, minigames, testing, migration); creating a project and wiring Game.init/the Vite plugin/Game.worker are in its setup.md file. Explains how to quickly find the characters, labels and assets a game already has (generated id file, Vite dev-server endpoints) instead of searching the code, how to play and inspect the running game through the Game.testing bridge (window.pixiVN), and gives a quick reference of the top-level Game API (Game.start, Game.onEnd, Game.addOnError, Game.onNavigate, Game.clear, save/load).
---

# Pixi'VN skill index

Official docs: [pixi-vn.com/start](https://pixi-vn.com/start). Full machine-readable index of every
doc page: [pixi-vn.com/llms.txt](https://pixi-vn.com/llms.txt). Exact signatures and types of every
export: [jsdocs.pixi-vn.com/pixi-vn](https://jsdocs.pixi-vn.com/pixi-vn).

## Assume a project created with `npm create pixi-vn@latest`

Almost every Pixi'VN project starts from the official generator:

```bash
npm create pixi-vn@latest                 # new project
npm create pixi-vn@latest add <feature>   # add an integration to it (e.g. live2d, spine2d, aseprite, quest-system)
```

Such a project is already wired up (`Game.init`, Vite plugin, routing, UI, save slots) and usually
ships its own `AGENTS.md`/README describing its folders and conventions: **read that first** and
follow it; don't re-scaffold or re-wire what's already there. Read **`setup.md`** (in this skill folder) only to create a
project, add Pixi'VN to an existing one, or change how the game boots.

## Skill map: which skill to load

Find the task, then load the matching skill before writing code. Several tasks need more than one
skill (e.g. a new scene: `pixi-vn-narration` + `pixi-vn-characters` + `pixi-vn-canvas`).

| Task | Skill |
| --- | --- |
| Create a project, add Pixi'VN to an existing one, `Game.init`/`main.ts`, Vite plugin options, `Game.worker`, optional plugins | [`setup.md`](setup.md) in this skill |
| Write story content: labels, dialogue, choices, jumps/calls, branching | [pixi-vn-narration](../narration/SKILL.md) |
| Define and register characters used in dialogue | [pixi-vn-characters](../characters/SKILL.md) |
| Show/move/remove images, sprites, text, video; transitions, effects, animations; custom components | [pixi-vn-canvas](../canvas/SKILL.md) |
| Register and load images/audio/video (local vs. online, manifest/bundles) | [pixi-vn-assets](../assets/SKILL.md) |
| Music, sound effects, voice, audio channels, filters | [pixi-vn-sound](../sound/SKILL.md) |
| Game variables, flags, custom persisted classes | [pixi-vn-storage](../storage/SKILL.md) |
| Save/load, save slots, quick-save, continue game, saves after a game update | [pixi-vn-saves](../saves/SKILL.md) |
| Go back/rewind, backlog/history log | [pixi-vn-history](../history/SKILL.md) |
| Menus, HUD, dialogue box, settings screens, UI routing and theming | [pixi-vn-ui](../ui/SKILL.md) |
| Add a minigame (snake, quiz, puzzle, ...) | [pixi-vn-minigames](../minigames/SKILL.md) |
| Play-test the running game from an AI agent/script (`Game.testing`) | [pixi-vn-testing](../testing/SKILL.md) |
| Upgrade a project to a newer Pixi'VN version, fix a breaking-change error | [pixi-vn-migration](../migration/SKILL.md) |

If none fits, consult [pixi-vn.com/llms.txt](https://pixi-vn.com/llms.txt) and the
[JSDoc API reference](https://jsdocs.pixi-vn.com/pixi-vn).

## Find what the game already has (characters, labels, assets)

Before writing dialogue, a jump or an image, you need the ids that exist. Don't grep the whole
project for `newLabel`/`new CharacterBaseModel`/manifest entries — use what the Vite plugin
(`vitePluginPixivn`, wired in every template's `vite.config.ts`) already computes, in this order:

1. **The generated id file** — the plugin's `typeFilePath` option, usually `src/pixi-vn.keys.gen.ts`
   (check `vite.config.ts`). It is regenerated on every dev start/content change and exports
   `characterIds`, `labelIds`, `bundleIds` and `assetAliasIds` (plus enums), and narrows
   `CharacterIdType`/`LabelIdType`/... so a wrong id is a type error. Reading one file gives you every
   id; `tsc` then tells you if you used a wrong one.
2. **The dev-server endpoints** — while the dev server is running (`npm run dev`, default
   `http://localhost:5173`), plain `GET` requests return live data, including content that isn't
   TypeScript (e.g. labels compiled from ink):

   | Endpoint | Returns |
   | --- | --- |
   | `GET /__pixi-vn/characters` | the registered characters as JSON objects (`id`, `defaultName`, `color`, `icon`, ...) |
   | `GET /__pixi-vn/labels` | every label id (TypeScript labels plus external providers such as ink) |
   | `GET /__pixi-vn/assets/manifest` | the PixiJS assets manifest: bundles and aliases (404 if not configured) |
   | `GET /__pixi-vn/canvas-options` | the canvas `width`/`height`, only if the app calls `setupPixivnViteData()` |

   ```bash
   curl http://localhost:5173/__pixi-vn/labels
   ```

   The paths are exported as constants from `@drincs/pixi-vn/vite` (`PIXIVN_DEV_API_CHARACTERS`,
   `PIXIVN_DEV_API_LABELS`, `PIXIVN_DEV_API_ASSETS_MANIFEST`, `PIXIVN_DEV_API_CANVAS_OPTIONS`). They
   exist only in dev, never in a production build.
3. **The running game** — in the browser, `window.pixiVN.getLabelIds()` and `getAssetIds()` (see the
   next section).

Without the Vite plugin (another bundler), fall back to the registries at runtime:
`RegisteredCharacters.keys()`, `RegisteredLabels.keys()`. How to configure the plugin itself is in
`setup.md`.

## Play and inspect the running game: `Game.testing`

To check that a change actually works, play the game instead of guessing from the code. In dev, the
`Game.testing` bridge is exposed on `window.pixiVN` (the Vite plugin's `testing` option enables it by
default; without Vite the app calls `Game.testing.enable()`). Evaluate these in the page — with the
Chrome DevTools MCP server if available (`evaluate_script`, plus `take_screenshot` to see the canvas
and `list_console_messages` for warnings):

```js
window.pixiVN.getState();          // dialogue, choices, input, canContinue, canGoBack, currentLabelId, stepCounter
await window.pixiVN.start("start"); // new game from a label
await window.pixiVN.continue();     // next step (won't pass an open choice menu)
await window.pixiVN.selectChoice(0); // pick getState().choices[i].choiceIndex
window.pixiVN.setInput("Liam");      // answer an input prompt, then continue()
await window.pixiVN.goBack();       // go back one step
await window.pixiVN.jump("label_id"); // or call("label_id")
window.pixiVN.storage.set("gold", 100); // read/write variables and flags
window.pixiVN.getLabelIds();        // every registered label id; getAssetIds() for asset aliases
window.pixiVN.errors;               // errors raised during the session (clearErrors() to reset)
```

The actions use the app's real `StepLabelProps` (pushed with `Game.testing.setProps`, which the
templates already do), so steps that call `props.navigate`/`props.t` work. `window.pixiVN.Game` gives
the full `Game` API (e.g. `exportGameState`/`restoreGameState` for snapshots). It's never enabled in a
production build. Full API, setup without Vite and recipes: `pixi-vn-testing`.

## Imports

**Import from the package root by default** — that's what every doc example and template does:

```ts
import { canvas, Game, narration, sound, storage } from "@drincs/pixi-vn";
```

The root entry loads every module, including the canvas (PixiJS) and the sound (Tone.js). In
particular cases, import only the module you need from its subpath:

```ts
import { narration, newLabel } from "@drincs/pixi-vn/narration";
import { storage } from "@drincs/pixi-vn/storage";
```

- **Environments where PixiJS or Web Audio can't run** — Vitest/Node scripts, CI, server-side code, a
  web worker: `@drincs/pixi-vn/narration`, `/storage`, `/history`, `/characters` and `/core` don't
  load `pixi.js` or `tone`, so importing them there doesn't fail. `/canvas`, `/sound`, `/filters` and the
  root do.
- **Lighter or faster-loading files** — e.g. a label file or a lazily loaded chunk that only uses
  narration and storage doesn't need to pull in the whole engine.
- **Things that live only in a subpath** — e.g. `filterDecorator` in `@drincs/pixi-vn/filters`, the
  raw `animate`/`createTimeline`/`timeline` in `@drincs/pixi-vn/animejs`, the Vite plugin in `@drincs/pixi-vn/vite`.

The singletons are the same object whichever path they're imported from, so mixing root and subpath
imports in a project is fine. Details in `setup.md`.

## `Game` API quick reference

`Game.init` must run before anything else; templates already do it (see `setup.md`).

| Function | Use |
| --- | --- |
| `Game.start(label, props)` | Clear everything and start the story from a label. |
| `Game.clear()` | Reset storage, canvas, sound, narration and history (e.g. back to the main menu). |
| `Game.addOnClear` | Reset your own (or a library's) state whenever `Game.clear()`/`Game.start()` resets the game — see `pixi-vn-saves`. |
| `Game.onEnd(handler)` | Runs when there is no step/label left to continue into. |
| `Game.addOnError(handler)` / `Game.removeOnError(handler)` | Error handlers, stackable; check `error instanceof PixiError` and `error.code` (e.g. `"unregistered_asset"`, `"obsolete_save"`, `"unregistered_element"`). `drawCanvasErrorHandler()` draws a placeholder for broken canvas elements. |
| `Game.onNavigate(fn)` | The app's router function, used e.g. on `onEnd` and when loading a save. |
| `Game.exportGameState()` / `Game.restoreGameState(data)` / `Game.jsonToGameState(json)` | Save/load — see `pixi-vn-saves`. |
| `Game.addOnExportGameState` / `Game.addOnRestoreGameState` | Extend or migrate saves — see `pixi-vn-saves`. |
| `Game.addOnExportGameStepState` / `Game.addOnRestoreGameStepState` | Rewind your own state when the player goes back — see `pixi-vn-saves`. |
| `Game.onStepStart`, `Game.onStepEnd`, `Game.onLoadingLabel`, `Game.onLabelStarting`, `Game.onLabelClosing` | Narration lifecycle hooks (`onLoadingLabel` is where a label background-loads its asset bundle — see `pixi-vn-assets`). |
| `Game.addOnPreContinue(handler)` | Runs before every "continue" (e.g. auto-save). |
| `Game.testing` | Devtools bridge for agents/scripts — see `pixi-vn-testing`. |
| `Game.worker` | Optional Web Worker for heavy computations — see `setup.md`. |

The `props` passed to steps, `onEnd` and error handlers is the project's augmented `StepLabelProps`
(typically in `src/pixi-vn.d.ts`: router `navigate`, i18n, toast, ...); check that file to see what's
available. Constants worth knowing: `PIXIVN_VERSION`, `CANVAS_APP_GAME_LAYER_ALIAS`, and
`SYSTEM_RESERVED_STORAGE_KEYS` (storage keys not to reuse).

## Companion packages and plugins

Separate npm packages built on `@drincs/pixi-vn`. When a project uses one, load its skills in
addition to the matching skill from the map.

| Package | Use it for | Skills / docs |
| --- | --- | --- |
| `@drincs/pixi-vn-ink` | Writing the story in [ink](https://github.com/inkle/ink) (`.ink` files, hashtag commands) instead of TypeScript labels | Own skill set: `npx skills@latest add DRincs-Productions/pixi-vn-ink@latest --skill '*' -g -y`. Entry point: `pixi-vn-ink`. Docs: [pixi-vn.com/ink](https://pixi-vn.com/ink) |
| `@drincs/nqtr` | Navigation, quests, time and routines for point-and-click adventures (`npm create pixi-vn@latest add quest-system`) | Own skill set: `npx skills@latest add DRincs-Productions/nqtr@latest --skill '*' -g -y`. Entry point: `nqtr`. Docs: [pixi-vn.com/nqtr](https://pixi-vn.com/nqtr) |
| `@drincs/pixi-vn-live2d`, `@drincs/pixi-vn-spine` | Live2D models and Spine skeletal animation on the canvas | `pixi-vn-canvas` ("External rendering plugins"); installation in `setup.md` |
| `@drincs/pixi-vn-ai` | Runtime dialogue/image generation | `pixi-vn-narration` ("Optional runtime AI") |
