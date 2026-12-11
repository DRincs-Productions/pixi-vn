import type { Ticker as PixiTicker, UPDATE_PRIORITY } from "@drincs/pixi-vn/pixi.js";
import { default as PIXI } from "@drincs/pixi-vn/pixi.js";
import { engine } from "animejs";

/**
 * Who advances Anime.js's global `engine` (the single clock behind every animation and timeline):
 * - `"pixi"`: one PixiJS ticker calls `engine.update()` on every frame, for as long as it runs. Synchronized with
 *   the PixiJS render loop and its update priorities. This is the default.
 * - `"animejs"`: Anime.js's own `requestAnimationFrame` loop. It stops by itself when no animation is running and
 *   restarts when one starts, but it is not synchronized with the PixiJS render loop (an animation can lag one frame
 *   behind the render) and ignores {@link DriverConfig.priority}.
 * - `"pixi-auto"`: like `"pixi"`, but the ticker is stopped while no animation is running and started again when
 *   one starts. Only animations created through this module are counted (see {@link trackAnimation}).
 */
export type DriverMode = "pixi" | "animejs" | "pixi-auto";

export interface DriverConfig {
    /**
     * @default "pixi"
     */
    mode?: DriverMode;
    /**
     * The PixiJS ticker that drives the engine (`"pixi"` and `"pixi-auto"` only). If not provided, a dedicated
     * ticker is created, so it also works without a canvas (headless).
     */
    ticker?: PixiTicker;
    /**
     * The update priority of the engine callback on the ticker (`"pixi"` and `"pixi-auto"` only).
     */
    priority?: UPDATE_PRIORITY;
    /**
     * If `false`, the driver never starts the ticker by itself: the caller must start it (or call
     * `ticker.update()`). Useful for tests.
     * @default true
     */
    autoStart?: boolean;
    /**
     * Whether Anime.js pauses the engine while the document is hidden. In the `"pixi"` modes the PixiJS ticker
     * already decides what happens, so it defaults to `false`; in the `"animejs"` mode the Anime.js default is kept.
     */
    pauseOnDocumentHidden?: boolean;
}

// Every time in Pixi'VN is in seconds, so the Anime.js engine (one per page) works in seconds too: durations, delays,
// timeline positions, `currentTime`, springs. This also applies to the raw `animate`/`createTimeline`/`timeline`
// re-exported by this module and to any Anime.js code of the game. Do not set it back to "ms".
engine.timeUnit = "s";

let config: DriverConfig = {};
let driverTicker: PixiTicker | undefined;
let applied = false;
/** The animations (see {@link trackAnimation}) that are currently running. */
let running = 0;

const onTick = (ticker: PixiTicker) => engine.update(ticker.lastTime);

function detach() {
    if (driverTicker) {
        driverTicker.remove(onTick);
        if (!config.ticker) {
            driverTicker.destroy();
        }
        driverTicker = undefined;
    }
}

function apply() {
    const { mode = "pixi", ticker, priority, autoStart = true, pauseOnDocumentHidden } = config;
    detach();
    applied = true;
    if (mode === "animejs") {
        engine.useDefaultMainLoop = true;
        if (pauseOnDocumentHidden !== undefined) {
            engine.pauseOnDocumentHidden = pauseOnDocumentHidden;
        }
        engine.wake();
        return;
    }
    // Stops the loop of Anime.js if it was running (pause() cancels it, resume() cannot restart it).
    engine.useDefaultMainLoop = false;
    engine.pause();
    engine.resume();
    engine.pauseOnDocumentHidden = pauseOnDocumentHidden ?? false;
    driverTicker = ticker ?? new PIXI.Ticker();
    driverTicker.add(onTick, undefined, priority);
    if (autoStart && (mode === "pixi" || running > 0)) {
        driverTicker.start();
    }
}

/**
 * Configures the driver of the Anime.js engine. Call it before creating animations; calling it again replaces the
 * previous configuration. Without a call, the defaults of {@link DriverConfig} are used.
 */
export function setAnimejsDriver(newConfig: DriverConfig = {}): void {
    config = { ...newConfig };
    apply();
}

/**
 * The current driver configuration, with the PixiJS ticker (if any) that drives the engine.
 */
export function getAnimejsDriver(): Required<Pick<DriverConfig, "mode">> &
    DriverConfig & { ticker?: PixiTicker; running: number } {
    return { ...config, mode: config.mode ?? "pixi", ticker: driverTicker, running };
}

/** Applies the driver configuration the first time an animation is created. */
export function ensureAnimejsDriver(): void {
    if (!applied) {
        apply();
    }
}

function acquire() {
    ensureAnimejsDriver();
    running++;
    if (running === 1 && config.mode === "pixi-auto" && config.autoStart !== false) {
        driverTicker?.start();
    }
}

function release() {
    running = Math.max(0, running - 1);
    if (running === 0 && config.mode === "pixi-auto") {
        driverTicker?.stop();
    }
}

type Controllable = {
    pause(): unknown;
    resume(): unknown;
    play(): unknown;
    restart(): unknown;
    reverse(): unknown;
    alternate(): unknown;
    cancel(): unknown;
    revert(): unknown;
    complete(): unknown;
    then: (callback?: any) => Promise<any>;
};

/**
 * Registers an Anime.js animation (or timeline) with the driver: it counts as running from the moment it plays (or is
 * created with autoplay) until it is paused, cancelled, reverted, or completed. This is what lets the `"pixi-auto"`
 * mode stop the ticker when nothing is running. The animation is returned unchanged except for these hooks.
 *
 * Everything created through this module is already tracked; use it only for animations you create with `animejs`
 * directly.
 * @param animation The animation or timeline to track.
 * @param autoplay Whether the animation is already running. @default true
 */
export function trackAnimation<T extends Controllable>(animation: T, autoplay: boolean = true): T {
    ensureAnimejsDriver();
    let held = false;
    const hold = () => {
        if (!held) {
            held = true;
            acquire();
        }
    };
    const free = () => {
        if (held) {
            held = false;
            release();
        }
    };
    const wrap = (name: keyof Controllable, hook: () => void) => {
        const original = (animation[name] as () => unknown).bind(animation);
        (animation as any)[name] = (...args: unknown[]) => {
            hook();
            return (original as (...a: unknown[]) => unknown)(...args);
        };
    };
    for (const name of ["play", "resume", "restart", "reverse", "alternate"] as const) {
        wrap(name, hold);
    }
    for (const name of ["pause", "cancel", "revert", "complete"] as const) {
        wrap(name, free);
    }
    if (autoplay) {
        hold();
    }
    animation.then(free);
    return animation;
}
