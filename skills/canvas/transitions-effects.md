# Pixi'VN Canvas: transitions, effects and animations

Part of the `pixi-vn-canvas` skill — read `SKILL.md` first. This file covers the built-in transition
helpers, custom transitions built on `canvas.animate`/`filters.animate`, and the `effects` namespace
(shake and filter-based articulated animations).

## Transitions

Docs: [pixi-vn.com/start/canvas-transition](https://pixi-vn.com/start/canvas-transition).

Every entrance transition (`xIn`, `showWithDissolve`, `showWithFade`) takes `(target, props?, priority?)`.
`target` is the alias of the canvas element, which is also the asset to show, or `{ alias, component }` to
show a different asset under that alias. `component` is an asset alias or URL (a video URL adds a
`VideoSprite`), an array of them (an `ImageContainer`), `{ value, options }` to pass the element's options,
or an existing canvas element. The exit transitions (`xOut`, `removeWith*`) take `(alias, props?, priority?)`.

Each function replaces (or removes) whatever is currently registered under `alias`, transferring
position and running tickers from the old element automatically. They all return a `Promise` (or
array) of ticker ids you can pass to `tickers.forceCompletion` if you need to await completion, but
usually you just call and move on.

```ts
import { transitions } from "@drincs/pixi-vn";

// change background with a 1 s dissolve (all times are in seconds) ("bg-forest" is a manifest alias)
await transitions.showWithDissolve({ alias: "background", component: "bg-forest" }, { duration: 1 });

// slide a character sprite in from the left ("liam" is both the alias and the asset)
await transitions.moveIn("liam", { direction: "left", duration: 0.5 });

// show a different asset under the same alias
await transitions.zoomIn({ alias: "liam", component: "liam-happy" }, { duration: 0.5 });

// remove a character with a zoom-out toward the right edge
transitions.zoomOut("liam", { direction: "right", duration: 0.5 });
```

The other transitions in the namespace: `removeWithDissolve`, `removeWithFade` (cross-fade old -> new
with `showWithFade`, which falls back to a dissolve if nothing is there yet), `moveOut`, `zoomOut`,
and `pushIn`/`pushOut` (the new image pushes the old one off-screen).

`props` extends `AnimationOptions` from `@drincs/pixi-vn/animejs` — the
[Anime.js](https://animejs.com/documentation/animation) timing options, with **times in
seconds** as in the rest of Pixi'VN (`duration`, `delay`, `loop`, `alternate`, `ease` such as `"outQuad"`/`"inOutSine"`,
`spring`, ...) — plus a `completeOnContinue` flag (default `true`) that finishes the transition
immediately when the player advances the narration before the animation ends — leave this at its
default unless you specifically want an animation to be interruptible/ignored.

`props` also accepts an `id`, passed to Anime.js. Do **not** add one to transitions and effects by
default: add it only when asked. Then use `"{label id} - {transition or effect name} - {what it does}"`,
where the description is in English and has five words or fewer, e.g.
`transitions.moveIn({ alias: "liam", component: "liam-neutral" }, { id: "intro - moveIn - liam enters", duration: 0.5 })`.

A transition or effect that runs several animations gives the `id` to the main one only; the others get
a derived `id`, such as `"intro - moveIn - liam enters (old out)"` for the exit of the replaced element or
`"… (rgb split)"` for the second filter of a glitch. In the AnimatorKit editor only the main animation can
be saved, into the props: the others are visible and read the same props, so after a reload they follow
what was saved. The effects that move an element (`shakeEffect`, `swayEffect`, `bounceEffect`, ...) use
relative keyframes (`"+=10"`, `"*=1.2"`), so they start from wherever the element is. Editing one of their
keyframes in the editor writes that keyframe as an absolute value and the effect's parameters (`distance`,
`angle`, ...) no longer apply to that property: tune timing and ease freely, edit keyframes only to fix them
for that call.

### Generic reveal/filter transitions: wipe, iris, split, flash, blur, pixelate, glitch, twist, warp, ripple, noiseDissolve, tv, pinch

Like every transition, these are only exposed through the `transitions` namespace, each as a matched `xIn`/`xOut` pair with the same
`(target, props?, priority?)` / `(alias, props?, priority?)` shapes as above.
They favor a handful of configurable options over narrative-specific variants — e.g. there's one
`wipeIn`, not `wipeLeft`/`wipeRight`.

```ts
import { transitions } from "@drincs/pixi-vn";

// wipe: a moving boundary reveals/conceals the image. `angle` in degrees (0 = left-to-right, 90 =
// bottom-to-top, ...); `direction` ("up"/"down"/"left"/"right") is a shorthand for the 4 cardinal angles.
await transitions.wipeIn({ alias: "background", component: "bg-forest" }, {
  direction: "left",
  duration: 1,
});
await transitions.wipeIn({ alias: "background", component: "bg-night" }, { angle: 45, duration: 1 }); // diagonal wipe
transitions.wipeOut("background", { angle: 180, invert: true, duration: 1 });

// iris: an expanding/contracting radial mask. `origin` is normalized (0-1) to the element's own bounds.
await transitions.irisIn({ alias: "liam", component: "liam-happy" }, {
  origin: { x: 0.5, y: 0.3 },
  duration: 0.8,
});
transitions.irisOut("liam", { aspect: 2, duration: 0.8 }); // aspect > 1 = wide ellipse instead of a circle

// split: two mask panels move apart/together - covers "curtain" effects without a dedicated API.
await transitions.splitIn({ alias: "background", component: "bg-forest" }, {
  orientation: "horizontal",
  duration: 1,
});
transitions.splitOut("background", {
  orientation: "vertical",
  origin: 0.3,
  duration: 1,
});

// flash: a configurable color overlay (not just white) fades in/hold/out, optionally pulsing.
await transitions.flashIn({ alias: "background", component: "bg-forest" }, { duration: 0.15 }); // white camera-flash reveal
transitions.flashOut("liam", {
  color: 0xff0033,
  holdDuration: 0.05,
  pulses: 3,
  duration: 0.1,
}); // red damage flash

// blur / pixelate: the image is shown already blurred/pixelated and resolves into focus (or the reverse for *Out).
await transitions.blurIn({ alias: "liam", component: "liam-happy" }, { strength: 40, duration: 1 });
transitions.blurOut("liam", { duration: 1 });
await transitions.pixelateIn({ alias: "background", component: "bg-forest" }, {
  pixelSize: 48,
  duration: 1,
});
transitions.pixelateOut("background", { duration: 1 });

// glitch: jittery slices + red/blue split, settling on *In, building up on *Out.
await transitions.glitchIn({ alias: "liam", component: "liam-happy" }, { strength: 40, bursts: 3 });
// twist: unwinds out of (or winds into) a swirl - `angle` in degrees, `origin` normalized.
transitions.twistOut("liam", { angle: 540 });
// warp: radial zoom-blur streaks, like dropping out of / jumping into hyperspace.
await transitions.warpIn({ alias: "background", component: "bg-space" }, { strength: 0.6 });
// ripple: fades in/out through a spreading water ring - dreams, magic, memories.
await transitions.rippleIn({ alias: "liam", component: "liam-dream" }, {
  origin: { x: 0.5, y: 0.3 },
});
// noiseDissolve: the classic VN image dissolve - organic noise blotches (`edge: "soft"` for a cloudy fade).
await transitions.noiseDissolveIn({ alias: "background", component: "bg-night" }, {
  edge: "hard",
  noiseScale: 8,
});
// tv: old TV switching on (dot -> glowing line -> image) / off; scales around the anchor (center it).
transitions.tvOut("liam", { lineThickness: 0.02, brightness: 3 });
// pinch: emerges from / is sucked into a point (`mode: "bulge"` puffs out instead).
transitions.pinchOut("liam", { mode: "pinch" });

// move/push also take an optional motion-blur trail (true = 40px, or a length in pixels).
await transitions.moveIn({ alias: "liam", component: "liam-happy" }, {
  direction: "right",
  duration: 0.6,
  motionBlur: true,
});
```

Distortion transitions (glitch, twist, warp, ripple, pinch) move pixels around, so they read best on
images with detail - on a flat, single-color element they're much less visible.

They compose freely since each drives its own mask (`wipe`/`iris`/`split`) or filter
(`blur`/`pixelate`/`glitch`/...) independently — e.g. call `blurIn` and then `wipeIn` on the same alias to
combine both. Common narrative effects are just **recipes** built from these primitives rather than
dedicated functions: a "blink"/eyes-opening effect is a color overlay plus an iris reveal, a
"dream"/flashback is `blurIn` + `showWithFade`, a memory transition is a color overlay plus
`blurIn`, a "curtain" is a configured `splitOut`, and a diagonal wipe is just `wipeIn`/`wipeOut`
with a non-cardinal `angle`.

### Creating custom transitions

Docs: [pixi-vn.com/start/canvas-transition#custom-functionality](https://pixi-vn.com/start/canvas-transition#custom-functionality).

A custom transition is just a plain function that adds/replaces a component and drives it with
`canvas.animate` — the same primitive `showWithDissolve`, `moveIn`, etc. are built on:

```ts
import { canvas, ImageSprite, UPDATE_PRIORITY } from "@drincs/pixi-vn";
import type { AnimationOptions } from "@drincs/pixi-vn/animejs";

export default async function showWithDissolve(
  alias: string,
  component: ImageSprite,
  props: AnimationOptions = {},
  priority?: UPDATE_PRIORITY,
): Promise<string[] | undefined> {
  const { completeOnContinue = true, ...options } = props;
  canvas.add(alias, component);
  component.alpha = 0;
  const id = canvas.animate(alias, { alpha: 1, ...options, completeOnContinue }, priority)?.id;
  if (component.haveEmptyTexture) await component.load();
  if (id) return [id];
}
```

If a component under the same alias may already exist, either let `canvas.add` replace it
outright (per the heredity-factor gotcha in `SKILL.md`), or explicitly swap it in first — rename the old
component's alias, add the new one, restore z-order, then transfer its properties/tickers — so an
in-flight animation on the old element carries over instead of snapping:

```ts
let oldComponentAlias: string | undefined;
const oldComponent = canvas.find(alias);
if (oldComponent) {
  oldComponentAlias = `${alias}_temp`;
  canvas.editAlias(alias, oldComponentAlias);
}
canvas.add(alias, component);
oldComponent?.parent?.setChildIndex(
  oldComponent,
  oldComponent.parent.getChildIndex(oldComponent) - 0.1,
);
oldComponentAlias && canvas.copyCanvasElementProperty(oldComponentAlias, alias);
oldComponentAlias && tickers.transfer(oldComponentAlias, alias, "duplicate");
```

To remove the old component only once the new one's transition finishes, pass
`aliasToRemoveAfter: oldComponentAlias` in `canvas.animate`'s `options` instead of removing it
manually. To have the old component run its own transition-out (instead of a hard cut), give it a
second `canvas.animate` call paused with `tickers.pause({ id })` and resumed via the new call's
`tickerIdToResume` option — see the wiki's own two worked examples for the exact sequencing.

**Animating a filter's own property instead of a component property** — for effects like blur,
pixelate, glow, or color grading, use `filters.animate` (from `@drincs/pixi-vn/filters`, available
since **v1.9.4**) instead of `canvas.animate`. It mirrors the same
`(alias, keyframes, options, priority)` shape with the `Filter` instance inserted as the second
argument; you attach the filter to `component.filters` yourself before animating, and detach +
destroy it in the `cleanup` callback (the 7th argument) once the animation completes — this is
exactly how `transitions.blurIn`/`blurOut`/`pixelateIn`/`pixelateOut` are implemented:

```ts
import { canvas, ImageSprite, UPDATE_PRIORITY } from "@drincs/pixi-vn";
import { filters } from "@drincs/pixi-vn/filters";
import type { AnimationOptions } from "@drincs/pixi-vn/animejs";

export default async function blurIn(
  alias: string,
  component: ImageSprite,
  props: AnimationOptions & { strength?: number } = {},
  priority?: UPDATE_PRIORITY,
): Promise<string[] | undefined> {
  const { strength = 32, completeOnContinue = true, ...options } = props;
  canvas.add(alias, component);
  const filter = new filters.BlurFilter({ strength });
  component.filters = [filter];
  const id = filters.animate(
    alias,
    filter,
    { strength: [strength, 0] },
    { ...options, completeOnContinue },
    priority,
    undefined, // apply - only needed when filter is undefined (see below)
    () => {
      component.filters = null;
      filter.destroy();
    },
  );
  if (component.haveEmptyTexture) await component.load();
  if (id) return [id];
}
```

`filters.animate` can also drive a plain numeric value with no live filter — pass `undefined` as
the filter and an `apply` callback (called every frame with the interpolated value) instead. This
is how `wipeIn`/`irisIn`/`splitIn` animate their mask geometry (a growing radius, a moving
boundary), since a mask has no filter property to write directly.

## Shake and other articulated animations

The `effects` namespace holds "articulated animations" — helpers built on top of `canvas.animate`
that bake a full keyframe array once and animate it in a single call (docs:
[canvas-articulated-animations-effects](https://pixi-vn.com/start/canvas-articulated-animations-effects),
[canvas-motion](https://pixi-vn.com/start/canvas-motion)). Like the transitions above, these are
generic primitives — the effect describes _how_ a component moves, the game decides _what_ that
means (a hit reaction, an idle fidget, an emphasis beat, ...).

```ts
import { effects, canvas } from "@drincs/pixi-vn";

// shake a canvas element horizontally
await effects.shakeEffect("screen-flash-target", {
  shakeType: "horizontal",
  maxShockSize: 15,
  shocksNumber: 10,
});

// bounce: one-directional decaying displacement, e.g. a character landing a jump
await effects.bounceEffect("liam", {
  direction: "up",
  distance: 30,
  bounces: 3,
});

// pulse: decaying scale bump, e.g. emphasizing a UI element or a heartbeat
await effects.pulseEffect("liam", { scale: 1.3, pulses: 2 });

// hop: a single displacement-and-return, optionally with smaller decaying follow-up hops
await effects.hopEffect("liam", {
  direction: "up",
  distance: 40,
  secondaryHops: 2,
});

// wiggle: decaying rotation oscillation, e.g. a "no" head-shake or a nervous tic
await effects.wiggleEffect("liam", { angle: 15, repetitions: 3 });

// nod: decaying positional oscillation along one axis, e.g. a "yes" nod or a flinch
await effects.nodEffect("liam", {
  axis: "vertical",
  distance: 10,
  repetitions: 3,
});

// sway: smooth combined position+rotation drift, e.g. an idle breathing/swaying loop
// (decay defaults to 0 = constant amplitude, unlike the other primitives above)
await effects.swayEffect("liam", { distance: 8, angle: 3, repetitions: 4 });

// punch: a single fast impulse with a settle-back overshoot, e.g. taking a hit
await effects.punchEffect("liam", {
  mode: "scale",
  strength: 0.3,
  overshoot: 0.3,
});
await effects.punchEffect("liam", { mode: "rotation", strength: 20 });

// low-level: animate arbitrary numeric properties with keyframe arrays (times in seconds)
canvas.animate("liam", { alpha: [0, 1], y: [50, 0], duration: 0.8 });
```

There's no separate "tremble"/"vibration" primitive — that's just `shakeEffect` configured with a
small `maxShockSize` and a high `shocksNumber` (high-frequency, low-amplitude shaking).

## Filter-based articulated animations

The same `effects` namespace also has primitives built on the `filters` module (raw `pixi-filters`/
`pixi.js` filter classes, re-exported as `filters.*` - see `@drincs/pixi-vn/filters`) instead of
`canvas.animate`: each one attaches a filter to the component, drives one of the filter's own
properties through a decaying (or one-shot) keyframe array via `filters.animate`, and detaches/destroys
the filter once done - the component is left exactly as it was before, same guarantee as every effect
above.

```ts
import { effects } from "@drincs/pixi-vn";

// glitch: jittery, decaying bursts of slice displacement with a matching red/blue channel split
// (returns two ticker ids; `rgbSplit: 0` drops the channel split)
await effects.glitchEffect("liam", { strength: 40, bursts: 3, rgbSplit: 6 });

// chromaticAberration: red/blue channels split apart and snap back, in a decaying burst
await effects.chromaticAberrationEffect("liam", {
  strength: 8,
  axis: "horizontal",
});

// shockwave: a single ripple distortion travels outward from `origin` (normalized to the element's
// bounds) - by default until it has fully left the element
await effects.shockwaveEffect("liam", { origin: { x: 0.5, y: 0.5 } });

// radialBlur: a decaying burst of zoom-blur radiating from `origin` (normalized to the element's bounds)
await effects.radialBlurEffect("liam", { strength: 0.3, bursts: 1 });

// blurPulse: a repeated, decaying blur bump (distinct from blurIn/blurOut, which are one-shot
// reveal/conceal transitions, not a repeated pulse)
await effects.blurPulseEffect("liam", { strength: 8, pulses: 3 });

// vignettePulse: the edges darken and recover, in a repeated, decaying pulse - it darkens the corners
// of the element's own rectangle, so use it on backgrounds/full-frame images, not on characters
await effects.vignettePulseEffect("background", {
  strength: 1,
  pulses: 1,
  radius: 0.5,
});

// desaturate: color drains out and recovers - a single dip, not a repeated pulse
await effects.desaturateEffect("liam", { amount: 0, holdDuration: 0.2 });

// glowPulse: a repeated, decaying outward glow
await effects.glowPulseEffect("liam", {
  strength: 4,
  pulses: 3,
  color: 0xffee00,
});
```

All 8 are per-component (same `alias` pattern as everything else here) - there's no screen-wide/global
filter effect yet. Distortion effects (glitch, chromatic aberration, shockwave, radial blur) move
pixels around, so they only read on an image with detail/edges - on a flat, single-color element they
look like nothing happened. Build a custom one the same way: construct any `filters.*` class, attach it to
`component.filters` yourself, and drive it with `filters.animate` (see the low-level example just above
this section) - `AdjustmentFilter`/`HslAdjustmentFilter` (color grading), `CRTFilter`/`OldFilmFilter`
(retro looks), and `BloomFilter`/`AdvancedBloomFilter` (glow) are good starting points not covered above.

See [animations.md](animations.md) for the animation API and sequence syntax.
