# Canvas animation

## Property animation and sequences

`canvas.animate(componentOrAlias, parameters, priority)` is the primitive all transition
helpers are built on. Like [Anime.js `animate`](https://animejs.com/documentation/animation),
the properties to animate and the options go in the **same object**:

```ts
canvas.animate("alien", { x: 300, alpha: [0, 1], duration: 1, ease: "outQuad", completeOnContinue: true });
```

Every key of `AnimationOptions` is an option: `duration`, `delay`, `loopDelay` (seconds), `ease`, `spring`,
`loop`, `alternate`, `reversed`, `playbackRate`, `id`, ..., and the Pixi'VN ticker options
(`completeOnContinue`, `aliasToRemoveAfter`, `tickerIdToResume`, `tickerAliasToResume`). Every other key is
a property to animate: a target value or an array of values. Besides the component's own properties,
`pivotX`/`pivotY`/`scaleX`/`scaleY` can be animated. Pixi'VN tracks animation state
so it can be saved/restored — this is why you should prefer `canvas.animate` (or the transition
helpers) over driving PixiJS directly with your own `requestAnimationFrame` loop. Keyframes and
options must be plain data (no functions), since they are saved. A keyframe can also be a list of
tweens with their own timing, e.g. `{ alpha: [{ to: 1, duration: 0.2 }, { to: 0, duration: 0.8 }] }`.
Pixi'VN sets the Anime.js engine to seconds (`engine.timeUnit = "s"`), so every time (options, tweens,
positions) is passed to Anime.js as written. Do not set the engine back to milliseconds.

`canvas.animate` returns the **controls** of the animation (`AnimationControls`), or `undefined` if it
was not started: `pause()`, `resume()`, `complete()` (jumps to the end and runs the completion, async),
`remove()` (stops it without completing), `paused`, and `id`, the id of its ticker. They act through
`tickers` by id, so the state they change is saved, and they keep working after a save is loaded:

```ts
const lift = canvas.animate("hero", { y: 180, duration: 1.2 });
lift?.pause();
lift?.resume();
await lift?.complete();
tickers.find(lift!.id); // the ticker, for anything else
```

To play several animations on a **timeline**, use `canvas.timeline(options, priority)`, in the style of
Anime.js `createTimeline()`: `add(elements, { ...properties, ...timing }, position)` adds a step,
`label(name, position)` names a point of the timeline, and `play()` starts it and returns the same
controls. `position` says where a step starts: `"<<"` together with the previous step, `"<"` when it
ends, `"+=0.2"` 0.2 s after it ends, a number is the time from the start, a label, `"hit+=0.2"`, ...
By default a step starts when the previous one ends. The options of `canvas.timeline` are those of the
whole timeline (`loop`, `alternate`, `playbackRate`, `id`, ...) and the Pixi'VN ticker options
(`completeOnContinue`, `aliasToRemoveAfter`, ...); a step only takes its own timing.

```ts
const intro = canvas
  .timeline({ loop: 1 })
  .add("liam", { x: 600, duration: 0.8, ease: "inOutQuad" })
  .add("liam", { angle: 15, duration: 0.8 }, "<<") // rotates while moving
  .label("hit")
  .add(["bird", "alien"], { alpha: 0, duration: 0.3 }, "hit+=0.2")
  .play();
```

A timeline is saved, so it only holds plain data: there is no `call`, `sync`, `set` or callback, and
no function-based value or `stagger`. Use the raw `createTimeline` (below) when you need them.

Who advances the Anime.js engine is chosen with `Game.init`'s `animationDriver` option (`"pixi"`, the
default, uses a PixiJS ticker). For UI that is _not_ part of the saved scene graph (e.g. a PixiJS UI
overlay), import the raw `animate`/`createTimeline`/`timeline` from `@drincs/pixi-vn/animejs` instead
— they skip the save-state bookkeeping, can use callbacks, and run on the same engine. They are
wrappers around native Anime.js and, like any Anime.js code in the game, take times in **seconds**
because Pixi'VN sets the engine time unit. `canvas.animate` and `canvas.timeline` take the same
parameters as native Anime.js, but accept registered canvas aliases and track playback in saves and
history. Use `filters.animate` from `@drincs/pixi-vn/filters`
to animate filter properties in seconds. See [transitions-effects.md](transitions-effects.md)
for complete examples and lifecycle handling.

### Naming animations with `id`

Give an `id` to every complex animation (a timeline, several properties or keyframes, a long or
looping animation): it names the animation in the AnimatorKit editor and in the Anime.js engine, and
it must be a unique literal string. Use `"{label id} - {what it does}"`, where the description is in
English and has five words or fewer. In a timeline, give one to the timeline and one to each `add`:

```ts
// inside the label "intro"
canvas
  .timeline({ id: "intro - liam entrance", loop: 1 })
  .add("liam", { id: "intro - liam slides in", x: 600, duration: 0.8 })
  .add("liam", { id: "intro - liam turns", angle: 15, duration: 0.8 }, "<<")
  .play();
```

Very simple animations (a single property, a quick fade) do not need one.

## Authoring with AnimatorKit Editor

The [AnimatorKit editor](https://animejs.com/documentation/editor/getting-started/installation) edits
`canvas.animate` calls directly. Run `npx @animatorkit/editor` in the project (with Vite, add its plugin:
`import editor from "@animatorkit/editor/vite"`), then give each call to tune a unique, literal `id`
**in the same object** as the properties and the options:

```ts
canvas.animate("hero", { id: "intro - hero entrance", x: [0, 200], duration: 0.8, delay: 0.15, ease: "outQuad" });
```

The editor lists the animation, shows its times in seconds (the same engine unit as Pixi'VN), and its
Save writes the edited values back into that object. Keep the editor
in development only (see the [editor workflow](https://animejs.com/documentation/editor/getting-started/workflow)).

A `canvas.timeline` is editable too: pass an `id` in the options of the timeline and in the object of
each `add`. Save writes the edited values back into that object, and the edited `position` into the
third argument of `add`:

```ts
canvas
  .timeline({ id: "intro - hero entrance", loop: 1 })
  .add("hero", { id: "intro - hero slides in", x: 600, duration: 0.8 })
  .add("hero", { id: "intro - hero turns", angle: 45, duration: 0.8 }, "<<")
  .play();
```

For official agent guidance, read `node_modules/@animatorkit/editor/docs/agents.md` in an editor
project. See the [editor agent rules](https://animejs.com/documentation/editor/coding-agents/agents-md)
and [Anime.js API documentation](https://animejs.com/documentation/).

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

