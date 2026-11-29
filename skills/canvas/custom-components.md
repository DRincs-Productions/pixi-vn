# Pixi'VN Canvas: custom components and custom filters

Part of the `pixi-vn-canvas` skill — read `SKILL.md` first. This file covers creating your own canvas
components and filters **that survive save/load and go-back**. Reach for it only when the built-in
components (`ImageSprite`, `ImageContainer`, `VideoSprite`, `AnimatedSprite`, `Text`, `Container`, ...)
and the built-in filters can't express what you need.

Docs: [canvas-components#custom-components](https://pixi-vn.com/start/canvas-components#custom-components).

## Why registration matters

A save stores every canvas element as a plain memory object whose `pixivnId` says which class to
rebuild it with. On restore (loading a save, `stepHistory.back`), Pixi'VN looks the id up in a
registry, creates an instance and calls `setMemory`. So a custom component must be **registered**
and must **round-trip its own state** through `memory`/`setMemory`; otherwise it can be shown but
not restored.

## Custom component: `canvasComponentDecorator`

Extend a built-in component, register it with `@canvasComponentDecorator` and override `memory` and
`setMemory` for the extra fields:

```ts
import { canvasComponentDecorator, Sprite, type SpriteMemory } from "@drincs/pixi-vn";

interface AlienMemory extends SpriteMemory {
    direction: number;
    speed: number;
}

@canvasComponentDecorator({ name: "Alien" }) // the id stored in saves: keep it stable
export class Alien extends Sprite<AlienMemory> {
    direction = 0;
    speed = 0;

    override get memory(): AlienMemory {
        return { ...super.memory, direction: this.direction, speed: this.speed };
    }

    override async setMemory(memory: AlienMemory) {
        await super.setMemory(memory);
        this.direction = memory.direction;
        this.speed = memory.speed;
    }
}

// use it like any other component
canvas.add("alien", new Alien());
```

- The decorator sets the class's `pixivnId` to `name` (default: the class name — pass an explicit
  `name`, because minifiers rename classes). `super.memory` already includes it.
- The module that declares the class must be imported at startup (e.g. from the content entry point),
  **before** a save is loaded — not lazily inside a scene — or saved instances can't be restored.
- Optional decorator options: `getInstance(canvasClass, memory)` to build the instance yourself on
  restore, and `copyProperty(component, memory)` for `canvas.copyCanvasElementProperty`.
- Without decorators, call `RegisteredCanvasComponents.add(Alien, { name: "Alien" })`.

## Custom filter: `filterDecorator`

Filters attached to `component.filters` are saved too, but only for registered filter classes (the
built-in ones like `BlurFilter` and `PixelateFilter` already are). Register a custom filter with
`filterDecorator` from `@drincs/pixi-vn/filters`: `toMemory` reads the live parameters, and the same
object is passed back to the constructor on restore:

```ts
import { filterDecorator } from "@drincs/pixi-vn/filters";
import { Filter } from "pixi.js";

@filterDecorator({ name: "MyGlow", toMemory: (filter: MyGlowFilter) => ({ amount: filter.amount }) })
export class MyGlowFilter extends Filter {
    amount: number;
    constructor(args: { amount?: number } = {}) {
        super({ /* glProgram / gpuProgram / resources */ });
        this.amount = args.amount ?? 0;
    }
}
```

To animate a filter's properties, use `filters.animate` (see `transitions-effects.md`).

## Custom tickers

A custom continuous animation is a `TickerBase` subclass registered with `tickerDecorator` — see
`tickers.md`.

## When an update removes or renames them

Keep the ids (`name`) stable across releases. If a release removes a component or ticker, loading an
old save skips just that element and passes a `PixiError` with code `"unregistered_element"` to the
`Game.addOnError` handlers; if it renames one, migrate old saves with `migrateGameState`
(`canvasComponents`, `tickers`, `filters` options). Both are covered in `pixi-vn-saves`.
