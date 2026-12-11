# Pixi'VN Canvas: manual tickers (advanced)

Part of the `pixi-vn-canvas` skill — read `SKILL.md` first. This file covers **manual, low-level
ticker management**: registering a continuous/looping `Ticker` yourself and controlling it directly.
Reach for this only when `canvas.animate`, the transition helpers, or `effects.shakeEffect` (covered in
`SKILL.md`) don't fit — e.g. an indefinitely-looping effect with no fixed duration, or fine-grained
pause/resume/completion control over a specific running animation.

Docs: [pixi-vn.com/start/canvas-tickers](https://pixi-vn.com/start/canvas-tickers).

## The `tickers` singleton

Ticker management lives on its own `tickers` object, imported from `@drincs/pixi-vn` like `canvas`:

```ts
import { tickers } from "@drincs/pixi-vn";
```

## Registering a ticker

For continuous/looping effects (e.g. a custom rotation), register a `Ticker` class and attach it
to an alias:

```ts
tickers.add("alien", new RotateTicker({ speed: 0.2 }));
```

## Sequencing animations

To play animations one after another:

- **Animating properties** (position, alpha, scale, rotation, ...): use `canvas.timeline` — it is
  saved and restored like any other animation (see [animations.md](animations.md)):

  ```ts
  canvas
    .timeline()
    .add("alien", { angle: 360, duration: 2 })
    .add("alien", { angle: 0, duration: 2 })
    .play();
  ```

- **Custom `Ticker` classes**: there is no built-in way to chain them. Either write one custom
  ticker whose `fn` handles every phase (keep the phase state in its `args`, which is what gets
  saved), or add the next ticker from your own step code (e.g. in the next narration step).
  `canvas.timeline` steps only accept properties to animate, not `Ticker` instances.

## Pausing, resuming, removing, and completion

Use `tickers.pause(...)` / `tickers.resume(...)` to pause/resume by canvas alias or ticker id, and
`tickers.remove(id)` / `tickers.removeAll()` to stop them. `tickers.isPaused(alias, id?)` tells whether a
ticker (or, without `id`, any ticker of the alias) is paused. For an animation, the controls returned by
`canvas.animate` and `canvas.timeline(...).play()` do the same by id: `pause()`, `resume()`,
`complete()`, `remove()`, `paused`. If a goal-directed ticker (e.g. a
custom `TickerBase` subclass that moves a component to a destination) must finish before the current step ends — rather than being
interrupted by the player advancing — call `tickers.completeOnStepEnd({ id })`; this is distinct
from the `completeOnContinue` transition prop covered in `SKILL.md`.

Note also (from `SKILL.md`'s gotchas): `canvas.remove(alias)` removes tickers bound only to that
alias by default — pass `{ ignoreTickers: true }` if you intend to reattach them elsewhere first.

## Writing a custom `Ticker` subclass

Out of scope for a quick reference — see the `tickers` exports (`TickerBase`, `tickerDecorator`,
`RegisteredTickers`) in `@drincs/pixi-vn` if a project needs a genuinely new ticker type rather than
composing the built-in presets.
