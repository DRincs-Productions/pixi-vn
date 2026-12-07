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

The old `canvas.tickers` alias was removed in v1.10.0 — use `tickers` (see `pixi-vn-migration`).

## Registering a ticker

For continuous/looping effects (e.g. a custom rotation), register a `Ticker` class and attach it
to an alias:

```ts
tickers.add("alien", new RotateTicker({ speed: 0.2 }));
```

## Sequencing animations

`tickers.addSequence` was removed in v1.10.0 (sequences saved by older versions are still restored).
To play animations one after another:

- **Animating properties** (position, alpha, scale, rotation, ...): pass a sequence of segments to
  `canvas.animate` (or `filters.animate` for filter properties) — it is saved and restored like any
  other animation:

  ```ts
  canvas.animate("alien", [
    [{ angle: 360 }, { duration: 2 }],
    [{ angle: 0 }, { duration: 2 }],
  ]);
  ```

- **Custom `Ticker` classes**: there is no built-in way to chain them. Either write one custom
  ticker whose `fn` handles every phase (keep the phase state in its `args`, which is what gets
  saved), or add the next ticker from your own step code (e.g. in the next narration step).
  `canvas.animate` sequences only accept keyframes, not `Ticker` instances.

## Pausing, resuming, removing, and completion

Use `tickers.pause(...)` / `tickers.resume(...)` to pause/resume by canvas alias or ticker id, and
`tickers.remove(id)` / `tickers.removeAll()` to stop them. If a goal-directed ticker (e.g. a
custom `TickerBase` subclass that moves a component to a destination) must finish before the current step ends — rather than being
interrupted by the player advancing — call `tickers.completeOnStepEnd({ id })`; this is distinct
from the `completeOnContinue` transition prop covered in `SKILL.md`.

Note also (from `SKILL.md`'s gotchas): `canvas.remove(alias)` removes tickers bound only to that
alias by default — pass `{ ignoreTickers: true }` if you intend to reattach them elsewhere first.

## Writing a custom `Ticker` subclass

Out of scope for a quick reference — see the `tickers` exports (`TickerBase`, `tickerDecorator`,
`RegisteredTickers`) in `@drincs/pixi-vn` if a project needs a genuinely new ticker type rather than
composing the built-in presets.
