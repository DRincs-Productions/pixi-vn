---
name: pixi-vn-canvas
description: Use when adding, moving, or removing images, sprites, spritesheet frame animations (AnimatedSprite), text, or video on the Pixi'VN game canvas, or when applying or creating transitions (dissolve, fade, move, zoom, push, wipe, iris, split, flash, blur, pixelate, or a custom one built on `canvas.animate`/`filters.animate`), shake/animation effects, or ticker-based animations built on PixiJS. Covers the `canvas` singleton exported from `@drincs/pixi-vn`. For UI layers (HTML or PixiJS) mounted on top of the canvas, see `pixi-vn-ui` instead.
---

# Pixi'VN Canvas

The Canvas module is Pixi'VN's 2D scene graph, built directly on top of PixiJS. It manages
everything that is visually rendered in the game: background images, character sprites, text,
video, and the transitions/animations between them. Official docs:
[pixi-vn.com/start/canvas](https://pixi-vn.com/start/canvas).

Every symbol used below (`canvas`, `showImage`, `Sprite`, transition helpers, etc.) is exported
from the main package entry point:

```ts
import { canvas } from "@drincs/pixi-vn";
```

(Also available from the narrower `@drincs/pixi-vn/canvas` subpath — see `pixi-vn` for when to prefer that.)

## When to use this skill

Load this skill whenever a task involves:

- Showing, replacing, or removing an image/sprite/video/text on screen.
- Building a composite character sprite out of several image layers.
- Applying a transition (dissolve, fade, move, zoom, push, wipe, iris, split, flash, blur, pixelate) when a background or sprite changes.
- Adding a shake effect or a custom PixiJS-ticker-driven animation.
- Reading or modifying canvas element position/anchor/alpha/zIndex.

For building/mounting UI layers (HTML or PixiJS) on top of the canvas, use `pixi-vn-ui` instead —
this skill is about the `gameLayer` save-able scene graph, not UI chrome.

For dialogue/character-portrait logic use `pixi-vn-characters` and `pixi-vn-narration` instead;
this skill is about the underlying rendering primitives.

## Core mental model

- **`canvas`** (from `@drincs/pixi-vn`) is the single entry-point object developers use. It wraps
  a PixiJS `Application` and exposes methods to manage canvas elements and layers. Call `await canvas.init(element, options)` once at startup (this is
  normally done for you by `Game.init(...)` from the core package — see `setup.md` in `pixi-vn`).
- **Elements are tracked by alias, not by variable** ([docs](https://pixi-vn.com/start/canvas-alias)).
  `canvas.add(alias, component)` inserts a component (an instance of `Container`, `Sprite`,
  `ImageSprite`, `ImageContainer`, `Text`, `VideoSprite`, or `AnimatedSprite`) into `canvas.layers.gameLayer` (a single
  PixiJS `Container` that holds all "in-scene" elements) and sets `component.label = alias`. Use
  `canvas.find<T>(alias)` to look elements back up and `canvas.remove(alias)` to remove them.
  Aliases are also how Pixi'VN saves/restores canvas state (see `pixi-vn-storage`), so prefer the
  alias-based helpers below over holding onto raw object references across steps.
- **Every element class is a save-able extension of a PixiJS class**: `Container` extends
  `PIXI.Container`, `Sprite`/`ImageSprite`/`VideoSprite` extend `PIXI.Sprite`, `AnimatedSprite`
  extends `PIXI.AnimatedSprite`, `Text` extends `PIXI.Text`. They add a `.memory` getter / `.setMemory()` for serialization, plus convenience
  properties (`anchor`, `align`, `percentagePosition`, `xAlign`/`yAlign`, `percentageX`/`percentageY`)
  as alternative ways to position an element without doing pixel math.
- **`Layer`** is just a type alias for a plain `PIXI.Container<ContainerChild>` — there's no
  special Layer class. A separate, non-save-able PixiJS Container can be attached directly to the
  stage as a sibling of `gameLayer` (`canvas.layers.add`/`get`/`remove`) — see `pixi-vn-ui`
  for that API, it's how UI layers (HTML or PixiJS) are built on top of the canvas.
- **Tickers** are how frame-based animation and effects work under the hood; `canvas.animate(...)`
  (built on the `motion` library) is the high-level way to animate numeric properties over time,
  and it is what all the built-in transition helpers use internally. Running tickers are managed
  through the separate **`tickers`** singleton (also from `@drincs/pixi-vn`, not a member of
  `canvas` — the old `canvas.tickers` is a deprecated alias of it).

## Showing and removing an image

```ts
import { canvas, addImage, showImage } from "@drincs/pixi-vn";

// addImage() creates + registers the sprite but does NOT load/display the texture yet
const bunny1 = addImage("bunny1"); // "bunny1" is an alias registered in the assets manifest
await bunny1.load();

// showImage() is addImage() + load() in one call
const bunny2 = await showImage("bunny2");
// options can be passed directly as 2nd argument: the alias is also the asset alias
const bg = await showImage("bg", { xAlign: 0.5, zIndex: -1 });
// a different asset than the alias: (alias, assetAliasOrUrl, options)
const bunny3 = await showImage("bunny3", "bunny2", { xAlign: 1 });
bunny2.anchor = 0.5;
bunny2.x = canvas.width / 2;
bunny2.y = canvas.height / 2;

// remove it later by alias
canvas.remove("bunny1");
```

Always pass a manifest **alias** (as above), not a raw URL/path — see `pixi-vn-assets` for how
assets get registered (local vs. online) and loaded. `addImage`/`showImage` do also accept a raw
URL as a second argument for quick prototyping, but that couples code to a specific file location;
`addImage`/`showImage` throw a `PixiError` if neither a URL nor a registered alias resolves. Both
return an `ImageSprite`. Since 1.9.9 `addImage`/`showImage`, `addVideo`/`showVideo` and
`addAnimatedSprite`/`showAnimatedSprite` accept both `(alias, options?)` and `(alias, url?, options?)`;
passing `undefined` as url also means "use the alias".

For a composite image made of multiple stacked textures (e.g. a character body + outfit + face),
use `ImageContainer` via `addImageCointainer` / `showImageContainer` (note the exported spelling
"Cointainer"):

```ts
import { showImageContainer } from "@drincs/pixi-vn";

const liam = await showImageContainer("liam", ["liam-body", "liam-head"]);
```

## Adding text

```ts
import { showText } from "@drincs/pixi-vn";

showText("score-label", "Score: 0", {
  fontSize: 24,
  fill: "white",
  x: 20,
  y: 20,
});
```

`showText(alias, text, options)` creates/replaces a `Text` element (extends `PIXI.Text`) and adds
it to the canvas immediately. `options` is `TextOptions` (PixiJS `CanvasTextOptions` plus the
`align`/`percentagePosition` positioning extensions), so `style`, `fontSize`, `fill`, `x`/`y`, etc.
all work as in plain PixiJS.

## Playing a video

```ts
import { showVideo } from "@drincs/pixi-vn";

const film = await showVideo("intro-film"); // "intro-film" resolves via the assets manifest
film.loop = true;
// film.pause(), film.play(), film.restart(), film.currentTime = 2
```

`addVideo`/`showVideo` mirror `addImage`/`showImage` and return a `VideoSprite` (extends
`ImageSprite`). Files are also recognized as videos by extension automatically anywhere a
transition helper accepts an image URL (`.mp4`, `.webm`, `.mov`, etc. — see `checkIfVideo`).

React to the end of a video with the `"ended"` event (the `ended` event of the underlying
`HTMLVideoElement`). As with `AnimatedSprite` events, a listener registered with `@eventDecorator()`
is saved and restored; it receives `(component)` and is not called while the video loads or a save
is restored. The listener follows the video element: replacing the texture (`load()`, `texture = ...`)
moves it to the new video, and `destroy()` removes it. A looping video (`loop = true`) does not emit
`"ended"`, because the browser restarts it without firing `ended`.

```ts
import { canvas, eventDecorator, showVideo, VideoSprite } from "@drincs/pixi-vn";

export class FilmEvents {
    @eventDecorator()
    static remove(component: VideoSprite) {
        canvas.remove(component.label);
    }
}

const film = await showVideo("intro-film");
film.on("ended", FilmEvents.remove);
```

Custom components can reuse the same mechanism with `EventSuppressor`: emit savable events through
`suppressor.emit(this, "myEvent", ...args)` and wrap loading/restoring in `suppressor.run(...)`. Only
the events emitted through the suppressor are silenced (pointer events are not), and nested or
concurrent `run` calls keep them silenced until the last one finishes, even if one throws.

## Playing a frame animation (spritesheet)

```ts
import { AnimatedSprite, Assets, canvas, showAnimatedSprite } from "@drincs/pixi-vn";

// usually registered in the assets manifest (see pixi-vn-assets)
Assets.add({ alias: "explosion", src: "https://pixijs.com/assets/spritesheet/mc.json" });

// all frames of a spritesheet JSON, in natural order ("frame2" before "frame10");
// the alias of the component is also the alias of the spritesheet
await showAnimatedSprite("explosion", {
    anchor: 0.5,
    align: 0.5,
    animationSpeed: 0.5, // plays by default; pass autoPlay: false to start stopped
});
// a different alias for the component: (alias, spritesheetAlias, options)
await showAnimatedSprite("explosion2", "explosion", { align: { x: 0.8, y: 0.5 } });
// a named animation of the spritesheet (its "animations" field)
await showAnimatedSprite("hero", { spritesheet: "hero-sheet", animation: "walk" });
// chosen frames, optionally with a duration in ms each
await showAnimatedSprite("blink", {
    spritesheet: "hero-sheet",
    frames: [{ texture: "eyes_open.png", time: 2000 }, "eyes_closed.png"],
});
// per-frame "duration" stored in the JSON (Aseprite / TexturePacker exports)
await showAnimatedSprite("digits", { spritesheet: "digits", useFrameDurations: true });
// separate images instead of a spritesheet
await showAnimatedSprite("flag", { frames: ["flag1", "flag2", "flag3"] });

// (alias, options): the alias is the spritesheet; { animation } alone also uses the alias as spritesheet
await showAnimatedSprite("fighter", { align: 0.5, animationSpeed: 0.4 });
await showAnimatedSprite("hero-sheet", { animation: "run" }, { align: 0.5 });

const hero = canvas.find<AnimatedSprite>("hero");
hero?.stop(); // play(), gotoAndStop(n), gotoAndPlay(n), loop, animationSpeed, currentFrame
```

React to the animation with the `"complete"` (end of a non-looping animation), `"loop"` and
`"frameChange"` events, not with the PixiJS `onComplete`/`onLoop`/`onFrameChange` callbacks: events
registered with `@eventDecorator()` are saved and restored like pointer events, callbacks are not.
Listeners receive `(component)`, or `(currentFrame, component)` for `"frameChange"`, and are not
called while frames load or a save is restored.

```ts
import { AnimatedSprite, canvas, eventDecorator, showAnimatedSprite } from "@drincs/pixi-vn";

export class ExplosionEvents {
    @eventDecorator()
    static remove(component: AnimatedSprite) {
        canvas.remove(component.label);
    }
}

const explosion = await showAnimatedSprite("explosion", { loop: false });
explosion.on("complete", ExplosionEvents.remove);
```

`addAnimatedSprite`/`showAnimatedSprite` mirror `addImage`/`showImage` and return an `AnimatedSprite`.
The second argument is an `AnimatedSpriteSource` (or a string, shorthand for `{ spritesheet }`); if
omitted, the alias itself is used as the spritesheet alias. The source holds only aliases and frame
names, which is what gets saved: on load/go-back the frames are rebuilt from it and the current frame,
playing state, `loop` and `animationSpeed` are restored. Building one by hand:
`new AnimatedSprite(options, source)` then `await sprite.load()` (frame/playing state set before
`load()`, e.g. `setFrame(3, true)`, is applied once loaded). Frames can only come from a `source`:
there is no `Texture[]` constructor, and `AnimatedSprite.fromFrames`/`fromImages` throw, because raw
textures can't be saved. Available since `@drincs/pixi-vn` 1.9.9.
`getSpritesheet(alias)` and `getAnimatedSpriteFrames(source)` are exported for custom components.

`.aseprite`/`.ase` files (Aseprite, LibreSprite) and `.pxo` files (Pixelorama) can be converted at build
time into spritesheets that `AnimatedSprite` uses directly, using the AssetPack plugin
[`@drincs/assetpack-plugin-aseprite`](https://www.npmjs.com/package/@drincs/assetpack-plugin-aseprite).
Tags become named `animation`s, and `useFrameDurations: true` applies the exported frame timing. The
quickest setup is `npm create pixi-vn@latest add aseprite`.

## Transitions, effects and animations

The full reference is in **`transitions-effects.md`** in this same skill folder — read it before
writing any transition or animation. In short:

- **Transition helpers** (`showWithDissolve`/`removeWithDissolve`, `showWithFade`/`removeWithFade`,
  `moveIn`/`moveOut`, `zoomIn`/`zoomOut`, `pushIn`/`pushOut`, plus the generic `transitions.*`
  reveals: wipe, iris, split, flash, blur, pixelate, ...) all take
  `(alias, componentOrUrl?, props?, priority?)` and replace whatever is registered under `alias`.
  `props.completeOnContinue` (default `true`) finishes the transition when the player advances.
- **`canvas.animate(componentOrAlias, keyframes, options)`** is the primitive every transition is
  built on (motion's `animate` semantics) and is saved/restored with the game — prefer it over your
  own `requestAnimationFrame` loop. For UI that isn't part of the saved scene, use the raw `animate`
  from `@drincs/pixi-vn/motion`.
- **`effects.*`** (e.g. `effects.shakeEffect`) are ready-made articulated animations; the filter-based
  ones (and custom transitions) use `filters.animate` from `@drincs/pixi-vn/filters`.

Docs: [canvas-transition](https://pixi-vn.com/start/canvas-transition),
[canvas-articulated-animations-effects](https://pixi-vn.com/start/canvas-articulated-animations-effects),
[canvas-motion](https://pixi-vn.com/start/canvas-motion).

## Frame tickers

`canvas.animate` and the transition helpers above already use tickers internally — most tasks never
need to touch the ticker API directly. For a genuinely continuous/looping custom effect (no fixed
duration) or manual pause/resume/completion control over a running animation, see **`tickers.md`**
in this same skill folder (registering a `Ticker`, `tickers.addSequence`,
`tickers.pause`/`resume`/`remove`, `tickers.completeOnStepEnd`). Docs:
[pixi-vn.com/start/canvas-tickers](https://pixi-vn.com/start/canvas-tickers).

## Custom components, filters and tickers

To create your own canvas component (extending `Sprite`, `Container`, ...) or a custom filter that
must survive save/load and go-back, read **`custom-components.md`** in this same skill folder
(`canvasComponentDecorator`, `filterDecorator`, `memory`/`setMemory`). Custom tickers are in
`tickers.md`.

If a game update removes or renames one of them, old saves still load: a removed component/ticker is
skipped and reported to `Game.addOnError` as a `PixiError` with code `"unregistered_element"`, and
renamed ids are migrated with `migrateGameState` — see `pixi-vn-saves`.

## External rendering plugins

These optional packages are installed separately from `@drincs/pixi-vn`; their component
classes must be imported from the plugin, not the engine. Check the installed package's peer
dependencies and types before adapting examples to a project's PixiJS/Pixi'VN versions.

### Live2D: `@drincs/pixi-vn-live2d`

Use this wrapper around `untitled-pixi-live2d-engine` for Live2D models. In a template created with `create-pixi-vn`, install and set it up with `npm create pixi-vn@latest add live2d`. Register its render
plugin **before** `Game.init()` (or `canvas.init()`):

```ts
import { extensions } from "pixi.js";
import { Live2DPlugin } from "@drincs/pixi-vn-live2d/core";

extensions.add(Live2DPlugin);
// Initialize the game/canvas after registering the plugin.
```

Once the canvas is initialized, register the model asset and await model readiness before
controlling it:

```ts
import { Assets, canvas } from "@drincs/pixi-vn";
import { Live2D } from "@drincs/pixi-vn-live2d";

Assets.add({ alias: "hero-model", src: "/models/hero/model3.json" });
const model = new Live2D({ source: "hero-model" });
await model.ready;
model.motion("Idle"); // Use a motion group present in this model.
canvas.add("hero", model);
```

Consult the [plugin README](https://github.com/DRincs-Productions/pixi-vn-live2d) for setup
and its [API reference](https://jsdocs.pixi-vn.com/pixi-vn-live2d)
(e.g. [`Live2DOptions`](https://jsdocs.pixi-vn.com/pixi-vn-live2d/index/interfaces/Live2DOptions)
for model options). Do not substitute `ImageSprite.load()` for `Live2D.ready`.

### Spine: `@drincs/pixi-vn-spine`

Use this wrapper around `@esotericsoftware/spine-pixi-v8` for skeletal animation. In a template created with `create-pixi-vn`, install and set it up with `npm create pixi-vn@latest add spine2d`. Add
`import "@drincs/pixi-vn-spine";` to the app entry point: importing the package registers
the serializable component. A lazy scene import alone is insufficient when a save is restored
before that scene has ever loaded.

Register the skeleton and atlas in the asset manifest, then load both before construction:

```ts
import { Assets, canvas } from "@drincs/pixi-vn";
import { Spine } from "@drincs/pixi-vn-spine";

await Assets.load(["hero-skeleton", "hero-atlas"]);
const model = new Spine({ skeleton: "hero-skeleton", atlas: "hero-atlas" });
model.setAnimation(0, "idle", true); // Animation names come from the skeleton.
canvas.add("hero", model);
```

See the [Spine guide](https://pixi-vn.com/start/canvas-spine2d) for skins and tracks and the
[package README](https://www.npmjs.com/package/@drincs/pixi-vn-spine) for save-registration
details. Exact signatures and types are in the
[API reference](https://jsdocs.pixi-vn.com/pixi-vn-spine). Keep the Pixi'VN wrapper when adding saved scene elements.

## UI layers

Persistent UI chrome (HUD, menus) does **not** live on `gameLayer` — it lives on a separate,
non-save-able layer built with `canvas.layers.add`/`get`/`remove` (PixiJS-only UI) or
`canvas.htmlLayers.add`/`get`/`remove` (mounting a DOM-based UI framework like React
or Vue). That whole API, plus the official template's layer-naming conventions, `extractImage()` for
save-file thumbnails, and how to build a UI purely out of PixiJS components, is covered by
`pixi-vn-ui` — reach for that skill instead whenever the task is about UI rather than the game scene.

## Gotchas

- **`AnimatedSprite` doesn't accept `onComplete`/`onFrameChange`/`onLoop` in its options** (like `Sprite`
  doesn't accept `on`): callbacks can't be saved, so use the `"complete"`/`"loop"`/`"frameChange"` events
  with `@eventDecorator()` instead.
- **`addImage`/`addVideo`/`addImageCointainer`/`addAnimatedSprite` only construct and register the element — the
  texture is not loaded/visible until you `await element.load()`.** The `show*` variants
  (`showImage`, `showVideo`, `showImageContainer`, `showAnimatedSprite`, and the transition helpers) call `load()` for
  you; prefer them unless you need to prepare an element off-screen first.
- **`getTexture`/`load()` throw a `PixiError` (`unregistered_asset`)** if the alias can't be
  resolved from the PixiJS `Assets` cache/manifest. See `pixi-vn-assets` for how to register an
  alias (local assets via AssetPack, or online assets in `src/assets/index.ts`) before referencing it here.
- **Adding an element with an alias that already exists replaces it** and — per the
  ["heredity factor"](https://pixi-vn.com/start/canvas-alias#heredity-factor) — copies over
  properties/`zIndex`/tickers from the old one by default (`canvas.add(alias, el, { ignoreOldStyle: true })`
  to opt out) — this is what lets `showImage("bg", newUrl)` "just work" as a same-alias swap.
- **`canvas.remove(alias)` also removes tickers** bound only to that alias; pass
  `{ ignoreTickers: true }` if you intend to reattach them elsewhere first.
- **Event listeners use plain PixiJS `.on(...)`, not a Pixi'VN-specific method** — a stray JSDoc
  comment in the `Sprite` source suggests `sprite.onEvent(...)`, but that method doesn't exist;
  the [official docs](https://pixi-vn.com/start/canvas-functions#add-a-listener-to-an-event) confirm
  `.on(...)` is correct. The Pixi'VN-specific part is **only** the `@eventDecorator()` requirement
  for save/load: `sprite.on("pointerdown", Events.handler)` only serializes correctly if
  `Events.handler` is a static method decorated with `@eventDecorator()` (from `@drincs/pixi-vn`);
  a plain inline arrow function will log a warning and not be restored after loading a save.
- **Positioning has multiple parallel systems** (docs: [canvas-position](https://pixi-vn.com/start/canvas-position))
  — pixel (`x`/`y`/`position`), anchor/`pivot` (where on the element itself the position point
  sits), `align`/`xAlign`/`yAlign` (Ren'Py-style percentage-of-canvas positioning, e.g. `0.5` =
  centered; per source JSDoc, **`pivot` does not affect `align`**), and
  `percentagePosition`/`percentageX`/`percentageY` (also percentage-of-parent, but **`pivot` does
  affect it**, unlike `align`). Setting `x`/`align`/`percentagePosition` on the same axis clears
  the others; check `element.positionType` / `element.positionInfo` if you need to know which mode
  is active.
- **`CANVAS_APP_GAME_LAYER_ALIAS` (`"__game_layer__"`) is reserved** — `canvas.add`, `remove`, and
  `addLayer` will refuse to use that alias.
- `canvas.pause()`/`canvas.resume()` stop/restart rendering and tickers for the whole game layer
  (e.g. when opening a menu) — remember to call `resume()` or elements will appear frozen.
  `pause()` also *suspends* the `AnimatedSprite`s and videos (`VideoSprite`) of the game layer (nested
  ones included). The suspension is temporary and separate from the playback the game asked for, as
  with `sound.unsaved.pauseAll()`: `AnimatedSprite.playing`, `VideoSprite.paused` and the save keep the
  requested state, and `stop()`/`gotoAndStop()`/`pause()`/`play()` called while paused are applied by
  `resume()` — an animation or video stopped before or during the pause stays stopped, the others
  continue. Animations and videos removed from the game layer while paused are not restarted by
  `resume()` (or `canvas.clear()`). Elements added while paused are not suspended, other layers are
  untouched (except that sprites sharing the same video element share its playback, and so its saved
  `paused` state). Plain PixiJS `AnimatedSprite`s and video
  sprites (not the pixi-vn components) are simply stopped and restarted if they were playing, so a stop
  requested on them while paused is not kept.

## Related skills

- pixi-vn (its `setup.md` file): project setup, `Game.init()`, and how the canvas is wired up at startup.
- pixi-vn-assets: registering images/video (local or online) and choosing when their bundle loads, before referencing them here by alias.
- pixi-vn-characters: character/emotion definitions that use canvas images under the hood for portraits.
- pixi-vn-narration: dialogue/step flow, and how canvas transitions integrate with `completeOnContinue`.
- pixi-vn-storage: how canvas element state (by alias) is saved and restored across game saves.
- pixi-vn-saves: loading saves after a game update that removed or renamed a component, ticker or filter.
- pixi-vn-ui: building/mounting UI layers (HTML or PixiJS) on top of the canvas — `addLayer`, `addHtmlLayer`, and building UI screens with PixiJS components.
