# Pixi'VN project setup and initialization

Part of the `pixi-vn` skill — read `SKILL.md` (the index) first.

Official docs: [pixi-vn.com/start](https://pixi-vn.com/start),
[templates](https://pixi-vn.com/start/templates). Everyday tasks start from `SKILL.md`: most projects are created with `npm create pixi-vn@latest` and are already wired up,
and their own `AGENTS.md`/README explains the folders. Read this file only to create a project, to
add Pixi'VN to an existing one, or to change how the game boots.

## Installing the library

Two paths, depending on whether a project already exists:

- **New project** — scaffold from an official template (recommended for anything from scratch):

  ```bash
  npm create pixi-vn@latest
  ```

  This generates a working project (index.html, entry point, bundler config) already wired to call `Game.init`, with pre-built menu/narration screens, VS Code launch configs, and (since template v2.0.0) TanStack Router for navigation. See [pixi-vn.com/start/templates](https://pixi-vn.com/start/templates) for the full generated project structure, available templates/demos, and how to run/customize one.

  The wizard asks for a narrative language and **defaults/suggests _Ink + TypeScript_** (it's listed first and pre-selected in the prompt for the Visual Novel, Text-based Story, and Point & Click Adventure project types) — plain **TypeScript** narration (what every skill in this set documents) is the other option, selectable in the same prompt. Ink support is a separate narrative language with its own syntax and its own skill set (`pixi-vn-ink`, see "Companion packages" in `SKILL.md`); nothing in this skill set requires it.

  The wizard's first question is the project/game type; the docs have a dedicated getting-started walkthrough for some of them — [pixi-vn.com/start/make-visual-novel](https://pixi-vn.com/start/make-visual-novel) for "Visual Novel", [pixi-vn.com/nqtr/make-point-and-click](https://pixi-vn.com/nqtr/make-point-and-click) for "Point & Click Adventure" — worth pointing a developer to the matching one for their project type, in addition to the general [pixi-vn.com/start/templates](https://pixi-vn.com/start/templates) page above. The "Point & Click Adventure" type is built on `@drincs/nqtr`, which has its own skill set (entry point `nqtr`, see "Companion packages" in `SKILL.md`).

- **Existing JS/TS project** — add the package directly:

  ```bash
  npm install @drincs/pixi-vn
  ```

### Peer dependencies for a new project

`@drincs/pixi-vn` does not bundle its own PixiJS/audio/animation stack — it declares compatible versions as peer dependencies (per `package.json`):

| Package          | Required version                                                                                                  |
| ---------------- | ----------------------------------------------------------------------------------------------------------------- |
| `pixi.js`        | `>=8.17.0`                                                                                                        |
| `pixi-filters`   | `>=6.1.0` (PixiJS's extended filter collection, usable by canvas filter-based transitions/effects)               |
| `tone`           | `>=15.1.0` (audio engine used by the sound module)                                                                |
| `animejs`        | `>=5.0.0` (engine of `canvas.animate`, transitions and effects since v1.10.0)                                     |
| `@pixi/devtools` | `>=2.0.0` (enables the PixiJS Devtools browser extension integration)                                             |
| `vite`           | `>=5.0.0` — **optional** peer dependency (only needed if you use Vite as your bundler; the official templates do) |

With npm 7+, `npm install @drincs/pixi-vn` also installs required peers automatically. If your package manager has peer auto-installation disabled, check the installed package's `peerDependencies` for the complete list. See the [v1.10.0 migration guide](../migration/v1.10.0.md) for compatibility with earlier releases.

### Import paths: `@drincs/pixi-vn` vs subpaths

Every module (canvas, characters, history, narration, sound, storage, ...) is available both from the package root and from its own subpath, e.g. `Game`/`canvas`/`sound` all from `@drincs/pixi-vn`, or `canvas` alone from `@drincs/pixi-vn/canvas`. **Default to importing from the root `@drincs/pixi-vn`** — that's what every official doc example and template does:

```ts
import { canvas, Game, narration, sound, storage } from "@drincs/pixi-vn";
```

Reach for a narrower subpath (`@drincs/pixi-vn/canvas`, `/sound`, `/characters`, `/storage`, `/narration`, `/core`, `/pixi.js`, `/animejs`) only when there's a concrete reason to avoid pulling in the whole package surface, such as a headless environment, a size-constrained bundle, or code that only uses one module.

## Initializing the game: `Game.init`

`Game.init` must be called before any other Pixi'VN function (narration, canvas, sound, storage, history). It has two forms:

1. **Full initialization** — sets up the internal `GameUnifier` state manager _and_ creates the PixiJS `Application` plus the canvas' interface `<div>`, attached to an HTML element:

   ```ts
   export async function init(
     element: HTMLElement,
     options: Partial<ApplicationOptions> & {
       id?: string; // default: "pixi-vn-canvas"
       navigate?: (path: string) => void | Promise<void>;
       resizeMode?: "contain" | "none"; // default: "contain"
       animationDriver?: DriverConfig; // default: { mode: "pixi" }
     },
     devtoolsOptions?: Devtools,
   ): Promise<void>;
   ```

   - `options` is `Partial<ApplicationOptions>` — i.e. every option accepted by a [PixiJS `Application`](https://pixijs.com/8.x/guides/components/application) (`width`, `height`, `backgroundColor`, `antialias`, ...) — plus these Pixi'VN-specific extras:
     - `id`: id of the generated canvas element.
     - `navigate`: the app's router navigation function (can also be set later with `Game.onNavigate`).
     - `resizeMode`: `"contain"` (fit within the parent, keep aspect ratio — default) or `"none"`.
     - `animationDriver` (v1.10.0+): who advances the Anime.js engine behind `canvas.animate`, transitions and effects — `"pixi"` (a PixiJS ticker, in sync with rendering — default), `"animejs"` (Anime.js's own loop), or `"pixi-auto"`. Most games never set it.
   - `devtoolsOptions` configures the [PixiJS Devtools](https://pixi-vn.com/start/canvas#use-pixijs-devtools-with-pixivn) integration.

2. **Headless initialization** — `Game.init()` with no arguments. This initializes only the internal `GameUnifier` (storage, narration, history bookkeeping) without creating a PixiJS `Application` or canvas. Useful if you only need save/load, storage, or narration logic without rendering. If you call the 3-argument form but omit `element`/`options`, `Game.init` logs a warning and skips canvas setup the same way.

### Complete example

The official docs' inline example calls `.then()` and wires `Game.onNavigate` as a separate statement (see [pixi-vn.com/start](https://pixi-vn.com/start)); both that style and `await` are valid, and the `navigate` option can be passed inline instead of via a separate `Game.onNavigate` call. Here is the shape matching the current signature in `src/index.ts`:

```ts
// src/main.ts
import { Game } from "@drincs/pixi-vn";

const body = document.body;
if (!body) {
  throw new Error("body element not found");
}

await Game.init(body, {
  width: 1920,
  height: 1080,
  backgroundColor: "#303030",
  resizeMode: "contain",
  navigate: (path) => {
    // e.g. window.history.pushState({}, "", path)
  },
});

Game.onEnd(async (props) => {
  Game.clear();
  props.navigate("/end");
});

Game.addOnError((error, props) => {
  console.error("Error occurred", error);
});

await Game.start("start", {});
```

`Game.start` internally calls `Game.clear()` first, so there is no need to call `Game.clear()` before it yourself.

`props.navigate` above is not a built-in Pixi'VN prop — it exists only because the project augmented `StepLabelProps` via declaration merging (typically in a `pixi-vn.d.ts` file, as every official template does). The same `StepLabelProps` type is used for the props passed to `Game.onEnd`, `Game.addOnError`, and every narration step, so whatever you add there (a `navigate` function, or any other custom prop) becomes available in all of them:

```ts title="pixi-vn.d.ts"
declare module "@drincs/pixi-vn" {
  interface StepLabelProps {
    navigate: (route: string) => void;
  }
}
```

See also: [pixi-vn.com/start/interface-navigate](https://pixi-vn.com/start/interface-navigate) for the full navigation pattern (including the `# navigate` ink hashtag command and blocking the browser back/forward buttons). For the full set of fields the official React template actually adds this way (router `navigate`, i18n, `toast`, interface invalidation), see "Real-world project layout (official React template)" below.

## Project structure

A typical Pixi'VN project (as generated by `npm create pixi-vn@latest`, or as set up manually):

```
index.html          # loads /src/main.ts as an ES module
src/main.ts          # calls Game.init(), Game.onEnd(), Game.addOnError(), Game.onNavigate(), Game.start()
styles.css           # full-viewport, no scroll/margin, dark background behind the canvas
```

The canonical minimal `index.html` mounts a root `<div id="root">` that becomes (or contains) the element passed to `Game.init`, and loads the entry point as an ES module:

```html title="index.html"
<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Game</title>
  </head>
  <body>
    <div id="root"></div>
    <script type="module" src="/src/main.ts"></script>
  </body>
</html>
```

Paired with a `styles.css` that makes the canvas fill the viewport with no scrollbars or margin:

```css title="styles.css"
html,
body {
  background-color: #242424;
  height: 100%;
}

body {
  margin: 0;
  min-height: 100vh;
  display: flex;
  overflow: hidden;
}
```

Real templates generated by `npm create pixi-vn@latest` are richer than this minimal sketch: narrative content lives under `ink/` (`.ink` scripts) and `src/content/` (`labels/*.label.ts`, `characters.ts`), UI screens under `src/components/`/`src/routes/` (TanStack Router), and `src/pixi-vn.d.ts` is exactly where the `StepLabelProps` augmentation shown above lives. Full breakdown: [pixi-vn.com/start/templates#project-structure](https://pixi-vn.com/start/templates#project-structure).

Note also that Pixi'VN deliberately has no built-in UI components — buttons, menus, and HUD are built with a regular JS framework (React/Vue/PixiJS) layered over the canvas via `canvas.htmlLayers.add`/`canvas.layers.add`. Canvas state is included in saves; UI state is not, so persist any UI-only state yourself. See [pixi-vn.com/start/interface](https://pixi-vn.com/start/interface).

A few constants worth knowing about (exported from `@drincs/pixi-vn`, defined in `src/constants.ts`): `PIXIVN_VERSION` (the installed library version, embedded in `GameState.pixivn_version` for save-file compatibility checks) and `CANVAS_APP_GAME_LAYER_ALIAS` (the alias of the root canvas layer). `SYSTEM_RESERVED_STORAGE_KEYS` lists storage keys Pixi'VN reserves internally (dialogue, choices, input, characters, etc.) — avoid reusing these names for custom storage variables.

## Configuring the Vite plugin: `@drincs/pixi-vn/vite`

Every official template wires up `vitePluginPixivn` in `vite.config.ts`. It is optional (the core
library doesn't require Vite), but for a Vite project it's what loads the content, generates the
typed ids and exposes the dev-server endpoints described in `SKILL.md`.

```ts
// vite.config.ts
import { vitePluginPixivn } from "@drincs/pixi-vn/vite";

export default defineConfig({
  plugins: [
    vitePluginPixivn({
      content: "./src/content/index.ts",
      characters: "./src/content/characters.ts",
      labels: "./src/content/labels/*.label.ts",
      typeFilePath: "./src/pixi-vn.keys.gen.ts",
      assetsManifest: async (ssrLoadModule) => {
        const mod = await ssrLoadModule("./src/assets/index.ts");
        return mod.manifest;
      },
      workerFilePath: "./src/pixi-vn.worker.gen.ts",
      autoRegisterWorker: true,
    }),
  ],
});
```

| Option | What it does |
| --- | --- |
| `content` / `characters` / `labels` | Glob(s) of modules executed server-side (Vite SSR, in dev **and** during `vite build`) at startup, so `RegisteredCharacters`/`RegisteredLabels` are populated before any other plugin (e.g. the ink compiler) or the app runs. Editing a watched file hot-reloads just that content, without a full page reload. |
| `typeFilePath` | (Re)writes a file with `declare module` augmentations that narrow `CharacterIdType`, `LabelIdType`, `BundleIdType` and `AssetAliasIdType` to the known literals (`narration.call("typo")` becomes a compile error), plus `as const` arrays (`characterIds`, `labelIds`, `bundleIds`, `assetAliasIds`) and enums for runtime validation. Excluded from HMR. |
| `assetsManifest` | The PixiJS assets manifest (a value or an async function, typically the `manifest` from `src/assets/index.ts` — see `pixi-vn-assets`): feeds bundle/alias ids into the generated file and the `GET /__pixi-vn/assets/manifest` endpoint. |
| `testing` | Injects the `Game.testing` bridge in dev (default `true`; `{ windowKey }` to rename it, `false` to opt out) — see `pixi-vn-testing`. |
| `workerFilePath` | Writes a ready-made worker module for `Game.worker` (see below). |
| `autoRegisterWorker` | Registers that worker automatically on page load, also in production builds. Requires `workerFilePath`. |

Dev-server endpoints (`GET /__pixi-vn/characters`, `/labels`, `/assets/manifest`,
`/canvas-options`) are described in `SKILL.md`. The characters, labels and manifest endpoints are
read-only: they serve what the options above provide.

**Writing a plugin that integrates with it** (e.g. an ink compiler): the plugin exposes an `api` with
`contentLoaded` (a promise resolved once content is loaded), `characters`, `onReload(cb)`,
`setExternalLabels(providerId, labels)` / `clearExternalLabels(providerId)` (labels from another
source show up in the generated types and in `GET /__pixi-vn/labels`) and `setAssetsManifest(manifest)`.
An app doesn't need any of this.

`@drincs/pixi-vn/vite-listener` exports `setupPixivnViteData()`, a dev-only client function that POSTs
the canvas size to the dev server (`GET /__pixi-vn/canvas-options`). The assets manifest always
comes from the `assetsManifest` option (a value, or a function for a manifest computed later).

## Offloading work to a Web Worker: `Game.worker`

Pixi'VN can run its heavy, pure computations (history diffs for `stepHistory.back`, save export
cloning/diffing) in a Web Worker. It's optional: without a worker everything runs on the main thread
as before.

- **With the Vite plugin:** set `workerFilePath` and `autoRegisterWorker: true` (above) — no app code.
- **By hand:** `workerFilePath` alone generates the worker file; register it yourself after
  `Game.init`:

  ```ts
  import { Game } from "@drincs/pixi-vn";
  import PixivnWorker from "./pixi-vn.worker.gen?worker";

  Game.worker.register(new PixivnWorker());
  ```

- **Without Vite:** create a module worker whose messages go to `handleGameWorkerMessage` from
  `@drincs/pixi-vn/worker`, and pass it to `Game.worker.register(...)`.

`Game.worker.unregister()` removes it and `Game.worker.isAvailable` tells whether one is registered.
Don't register it both automatically and by hand: the second registration replaces the first.

## Real-world project layout (official React template)

Everything below reflects **the official `pixi-vn-react-template`'s convention** (what `npm create pixi-vn@latest` generates for the "TS narration + React" option) — it is one working way to organize a project, not a rule the library enforces. Other official/community templates (ink narration, non-React UI, headless) are free to lay things out differently; only `Game.init` running first is actually required.

### Named constants instead of hardcoded strings

The template defines layer/channel ids as constants in `src/constants.ts` instead of inlining string literals at each call site:

```ts
// src/constants.ts
export const CANVAS_UI_LAYER_NAME = "ui";
export const HTML_UI_LAYER_NAME = "ui";
export const HTML_CANVAS_LAYER_NAME = "canvas";
export const BGM_CHANNEL_NAME = "bgm";
export const SFX_CHANNEL_NAME = "sfx";
```

This keeps the `canvas.layers.add(...)`, `canvas.htmlLayers.add(...)`, and `sound.channels.add(...)` calls below typo-proof and greppable.

### Full `main.tsx` wiring

```tsx
Game.init(body, {
  id: HTML_CANVAS_LAYER_NAME,
  height: 1080,
  width: 1920,
  backgroundColor: "#303030",
  resizeMode: "contain",
}).then(() => {
  // A PixiJS-rendered layer for in-canvas UI elements
  canvas.layers.add(CANVAS_UI_LAYER_NAME, new Container());

  // One background music channel, one default channel for one-off sfx
  sound.channels.add(BGM_CHANNEL_NAME, { background: true });
  sound.channels.add(SFX_CHANNEL_NAME);
  sound.defaultChannelAlias = SFX_CHANNEL_NAME;

  // Mount a UI framework (React here) INSIDE the PixiJS canvas tree
  const root = document.getElementById("root")!;
  const htmlLayout = canvas.htmlLayers.add(HTML_UI_LAYER_NAME, root);
  if (!htmlLayout) throw new Error("htmlLayout not found");
  createRoot(htmlLayout).render(<App />);
});

Game.onEnd(async ({ navigate }) => {
  Game.clear();
  navigate({ to: "/" });
});

Game.addOnError(drawCanvasErrorHandler());
Game.addOnError((error, { toast, uiTransition }) => {
  toast?.error(uiTransition?.("allert_error_occurred"));
  console.error("Error occurred", error);
});

Game.onLoadingLabel((_stepId, { id }) => Assets.backgroundLoadBundle(id));
```

Key points:

- `canvas.layers.add` adds a PixiJS container drawn directly in the canvas render tree; `canvas.htmlLayers.add` instead hands back a DOM node kept in sync with a canvas-tracked layer, and is where any HTML/React/Vue UI gets mounted. This is the concrete mechanism behind "Pixi'VN has no built-in UI, bring your own framework" (see `pixi-vn-ui`).
- Multiple error handlers can be stacked: the library's own `drawCanvasErrorHandler()` (visualizes broken canvas elements) runs alongside a project-specific handler that shows a toast and logs to console.
- `Game.onLoadingLabel` fires as a label is about to run; the template uses it to kick off `Assets.backgroundLoadBundle(id)`, pre-warming an asset bundle named after the label id so images referenced by that label are already cached when needed.

### Auto-importing narrative content: `content/index.ts`

Instead of hand-maintaining an import list for every label/character file (and remembering to update it each time one is added), the template eagerly imports everything under `content/` purely for side effects, using Vite's `import.meta.glob`:

```ts
// src/content/index.ts
void import.meta.glob(["./**/*.ts", "./**/*.tsx", "!./index.ts"], {
  eager: true,
});
```

`main.tsx`/`App.tsx` then does a single `import "@/content"`. This works because defining a `Character` or calling `newLabel(...)` registers it as a side effect of the module executing — the glob guarantees every file under `content/` runs at startup with no per-file import to remember. (Bundlers other than Vite need their own equivalent, e.g. webpack's `require.context`.)

### Augmenting `StepLabelProps` for custom per-step context

`src/pixi-vn.d.ts` is where the template applies the declaration-merging pattern shown earlier in this skill (the `navigate` example) to add its actual project-specific fields to `StepLabelProps`:

```ts
// src/pixi-vn.d.ts
declare module "@drincs/pixi-vn" {
  interface StepLabelProps {
    navigate: UseNavigateResult<string>; // TanStack Router
    t: TFunction<[string], undefined>; // i18next: narration text
    uiTransition: TFunction<[string], undefined>; // i18next: UI chrome text
    toast: typeof toast; // sonner's toast function
    invalidateInterfaceData: (delay?: number) => Promise<void> | void;
  }
}
```

Whatever is added here becomes available on the `props` argument of every narration step, `Game.onEnd`, and `Game.addOnError` alike — a single place to inject router/i18n/toast/anything-else a project's narration layer needs. `t` vs `uiTransition` splits narration-text translations from UI-chrome translations; `invalidateInterfaceData` is a template-specific hook that forces UI data (e.g. a React Query cache) to refetch after a step changes something the interface depends on.

## Optional external plugins

For an existing React template, run `npm create pixi-vn@latest add <plugin>... [--dir <project>]`.
You can combine plugin IDs. Run your package manager's install command afterwards.

| Plugin ID | Template setup |
| --- | --- |
| `quest-system` | NQTR quest journal, translations and quest setup in Visual Novel or Interactive Fiction. |
| `time-system` | NQTR clock, calendar and `src/content/time-data.ts` in Visual Novel or Interactive Fiction, plus time commands when Ink is present. Point & Click already includes these features. |
| `rigby2d` | Rigby2D registration and Ink integration when the project uses Ink. |
| `spine2d` | Spine registration and Ink integration when the project uses Ink. |
| `live2d` | Live2D registration and Ink integration when the project uses Ink. |
| `aseprite` | AssetPack conversion of `.aseprite`, `.ase` and `.pxo` files. Requires AssetPack. |
| `ink` | Adds Ink alongside TypeScript narration, including Vite setup and an example knot at `ink/ink-example.ink`. |

Rigby2D and Spine also configure `skeleton-converter` in projects that use AssetPack.

Install only the integrations the game uses; these are separate npm packages, not exports
of `@drincs/pixi-vn`:

- `@drincs/pixi-vn-ai`: runtime dialogue/image generation. Await its `ai.init(...)` during
  startup; see [narration's AI notes](../narration/SKILL.md#optional-runtime-ai-drincspixi-vn-ai).
  API reference: [jsdocs.pixi-vn.com/pixi-vn-ai](https://jsdocs.pixi-vn.com/pixi-vn-ai).
- `@drincs/pixi-vn-live2d`: Live2D models. Register `Live2DPlugin` before initializing the
  canvas; see [canvas plugin setup](../canvas/SKILL.md#external-rendering-plugins).
  Add it to a `create-pixi-vn` template with `npm create pixi-vn@latest add live2d`.
  API reference: [jsdocs.pixi-vn.com/pixi-vn-live2d](https://jsdocs.pixi-vn.com/pixi-vn-live2d).
- `@drincs/pixi-vn-spine`: Spine skeletal animation. Import the package in the app entry
  point so saved components can be restored even before lazy scenes load; see
  [canvas plugin setup](../canvas/SKILL.md#external-rendering-plugins).
  Add it to a `create-pixi-vn` template with `npm create pixi-vn@latest add spine2d`.
  API reference: [jsdocs.pixi-vn.com/pixi-vn-spine](https://jsdocs.pixi-vn.com/pixi-vn-spine).

Check each plugin's installed peer dependencies against the project's engine/PixiJS version.

## Related skills

- `SKILL.md` (this skill's index) — skill map, discovering the game's characters/labels/assets, `Game` API quick reference.
- pixi-vn-assets — authoring the assets manifest passed to `assetsManifest`.
- pixi-vn-testing — the `Game.testing` bridge enabled by the `testing` option.
- pixi-vn-ui — mounting the UI framework on `canvas.htmlLayers`.
- pixi-vn-migration — upgrading an existing project to a newer Pixi'VN version.
