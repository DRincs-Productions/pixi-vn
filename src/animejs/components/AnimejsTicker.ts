import { trackAnimation } from "@animejs/driver";
import {
    canvas,
    createFilterTransitionApplier,
    type CanvasBaseInterface,
    type FilterTransitionConfig,
} from "@drincs/pixi-vn/canvas";
import { PixiError } from "@drincs/pixi-vn/core";
import type { Filter, UPDATE_PRIORITY } from "@drincs/pixi-vn/pixi.js";
import { tickers } from "@drincs/pixi-vn/tickers";
import type { Ticker, TickerArgs } from "@drincs/pixi-vn/tickers";
import sha1 from "crypto-js/sha1";
import { animate, createTimeline, type JSAnimation, type Timeline } from "animejs";
import {
    type AnimationOptions,
    type Keyframes,
    type SequenceAnimation,
    type SequenceOptions,
    type SequenceStep,
    splitOptions,
    toAnimeKeyframes,
    toAnimeTiming,
} from "../interfaces/AnimationOptions";

type Playback = JSAnimation | Timeline;

interface TArgs extends TickerArgs {
    /** The properties to animate: of the canvas elements (default) or, with `filterRef`/`valueRef`, of a filter. */
    keyframes?: Keyframes | Record<string, any>;
    /** A timeline of steps. When present, `keyframes` is ignored. */
    sequence?: SequenceStep[];
    options?: AnimationOptions | SequenceOptions;
    /**
     * Identifies the live filter this ticker drives ("the `index`-th entry of `canvas.find(alias).filters`") in plain
     * data, so a ticker rebuilt from a save can find the real `Filter`. `detach` records that the original ticker had a
     * `cleanup`: the rebuilt one then detaches and destroys the filter on completion.
     */
    filterRef?: { alias: string; index: number; detach?: boolean };
    /**
     * For a number animated with an `apply` callback (no filter): a serializable description of what `apply`/`cleanup`
     * drive (today the `{ alias, config }` of a mask-based transition), from which a rebuilt ticker recreates both.
     */
    valueRef?: { alias: string; config: FilterTransitionConfig };
    /**
     * The properties read from the targets when the animation was created. They are saved so that a restored animation
     * starts from the same values instead of the ones the elements have now.
     */
    startState?: object;
    /**
     * The time the animation had reached when it was saved. It is internal and stays in **milliseconds** (the unit of
     * the saves of v1.10.x) even though the engine works in seconds.
     */
    time?: number;
}

interface TickerOptions {
    /** The filter to animate. Not saved: a rebuilt ticker finds it again from `args.filterRef`. */
    filter?: Filter;
    /** Called on every frame with the current value of the animated number (when there is no `filter`). */
    apply?: (value: number) => void;
    /** Called once, when the animation completes, to detach/destroy the filter or tear down what `apply` drives. */
    cleanup?: () => void;
    /** The duration of the ticker in seconds. If is undefined, the step will end only when the animation is finished. @default undefined */
    duration?: number;
    /** The priority of the ticker. @default UPDATE_PRIORITY.NORMAL */
    priority?: UPDATE_PRIORITY;
    /** The id of the ticker. Used by the system when restoring the tickers from a save. If not provided, a random id is generated. */
    id?: string;
    /** The aliases of the canvas elements that are connected to this ticker. @default [] */
    canvasElementAliases?: string[];
}

/** `pivotX`, `scaleX`, ... are not real properties of the canvas elements: they map to `pivot.x`, `scale.x`, ... */
const axisProperties: Record<string, ["pivot" | "scale", "x" | "y"]> = {
    pivotX: ["pivot", "x"],
    pivotY: ["pivot", "y"],
    scaleX: ["scale", "x"],
    scaleY: ["scale", "y"],
};

/**
 * The Pixi'VN ticker of an Anime.js animation. It owns **one** animation (or timeline) but **not** the clock: all the
 * animations are advanced by the single engine of Anime.js, which a driver (see `setAnimejsDriver`) connects to one
 * PixiJS ticker. The ticker exists so that Pixi'VN can save and restore the animation, pause it per canvas element
 * alias, and run the completion handling (`aliasToRemoveAfter`, `tickerAliasToResume`, `completeOnContinue`).
 *
 * What it animates depends on the arguments:
 * - `sequence`: a timeline of steps;
 * - a live `filter` or an `apply` callback (or their serializable `filterRef`/`valueRef`): the properties of a filter,
 *   or a plain number;
 * - otherwise: the properties of the canvas elements `canvasElementAliases` (`keyframes`).
 */
export default class AnimejsTicker implements Ticker<TArgs> {
    /**
     * @param args The arguments that you want to pass to the ticker.
     * @param options The options of the ticker.
     */
    constructor(args: TArgs, options?: TickerOptions) {
        const {
            duration,
            priority,
            id = this.generateTickerId(args),
            canvasElementAliases = [],
        } = options || {};
        this._args = args;
        this.duration = duration;
        this.priority = priority;
        this.id = id;
        this.canvasElementAliases = canvasElementAliases;
        if (options?.filter || options?.apply || args.filterRef || args.valueRef) {
            this.initFilter(args, options ?? {});
        }
    }
    readonly alias: string = "animejs";
    readonly id: string;
    duration?: number;
    priority?: UPDATE_PRIORITY;
    canvasElementAliases: string[] = [];
    private _args: TArgs;
    private _animation?: Playback;
    private stopped = false;
    private filter?: Filter;
    private apply?: (value: number) => void;
    private cleanup?: () => void;

    /** The properties read from the targets so far (see `TArgs.startState`). */
    private get startState(): Record<string, unknown> {
        if (!this._args.startState) {
            this._args.startState = {};
        }
        return this._args.startState as Record<string, unknown>;
    }

    get args(): TArgs {
        let filterRef = this._args.filterRef;
        if (filterRef && this.filter) {
            // The index may have changed if other filters were added or removed since.
            const index = AnimejsTicker.componentFilters(filterRef.alias).indexOf(this.filter);
            if (index !== -1) {
                filterRef = { ...filterRef, index };
            }
        }
        const time = this.savedTime();
        return { ...this._args, filterRef, time: time === undefined ? undefined : time * 1000 };
    }

    /**
     * The time to save. It is the time elapsed **inside the animation**, never the time of the ticker or of the game.
     * The only way it grows without limit is an infinite loop, so then only the position inside the loop is kept
     * (two loops with `alternate`, to keep the direction).
     */
    private savedTime(): number | undefined {
        const animation = this._animation;
        if (!animation) {
            return undefined;
        }
        const time = animation.currentTime;
        if (animation.iterationCount !== Infinity) {
            return time;
        }
        const options = this._args.options || {};
        const delay = options.delay ?? 0;
        const loopDelay = options.loopDelay ?? 0;
        const alternate = options.alternate;
        const cycle = (animation.iterationDuration + loopDelay) * (alternate ? 2 : 1);
        if (!(cycle > 0) || !Number.isFinite(cycle) || time <= delay) {
            return time;
        }
        return delay + ((time - delay) % cycle);
    }

    /** Creates the animation **paused** (`autoplay: false`): it is sought to the saved time and played in {@link start}. */
    private build(): Playback {
        const { anime } = splitOptions(this._args.options);
        const common = { ...anime, autoplay: false };
        const onComplete = () => {
            this.cleanup?.();
            this.onComplete();
        };
        if (this._args.sequence) {
            const timeline = createTimeline({ ...common, onComplete } as any);
            for (const step of this._args.sequence) {
                if ("label" in step) {
                    timeline.label(step.label, step.position as any);
                    continue;
                }
                const { target, keyframes, options, position } = step as SequenceAnimation;
                const aliases = Array.isArray(target) ? target : [target];
                timeline.add(
                    aliases.map((alias) => this.createItem(alias)) as any,
                    { ...toAnimeKeyframes(keyframes), ...toAnimeTiming(options) } as any,
                    position as any,
                );
            }
            return timeline;
        }
        const keyframes = toAnimeKeyframes(this._args.keyframes);
        if (this.filter) {
            return animate(
                this.createFilterItem() as any,
                { ...keyframes, ...common, onComplete } as any,
            );
        }
        if (this.apply) {
            const target = { value: 0 };
            return animate(target, {
                ...keyframes,
                ...common,
                onUpdate: () => {
                    if (!this.stopped) {
                        this.apply?.(target.value);
                    }
                },
                onComplete,
            } as any);
        }
        const items = this.canvasElementAliases.map((alias) => this.createItem(alias));
        return animate(items as any, { ...keyframes, ...common, onComplete } as any);
    }

    get animation(): Playback {
        if (!this._animation) {
            const animation = this.build();
            if (typeof this._args.time === "number") {
                // Restoring: jump to the saved time without firing callbacks.
                animation.seek(this._args.time / 1000, true);
            }
            this._animation = trackAnimation(animation, false);
        }
        return this._animation;
    }

    private generateTickerId(...args: unknown[]): string {
        try {
            return `${sha1(JSON.stringify(args)).toString()}_animejs_${Math.random().toString(36).substring(7)}`;
        } catch (e) {
            throw new PixiError("not_json_serializable", `Error to generate ticker id: ${e}`);
        }
    }

    /** Completes the animation, applying its final state. It is synchronous. */
    complete() {
        this.animation.complete();
    }
    stop() {
        this.stopped = true;
        this.animation.pause();
    }
    start() {
        if (this._args.options?.autoplay === false) {
            return;
        }
        this.animation.play();
    }
    pause() {
        this.animation.pause();
    }
    play() {
        if (this.stopped) {
            return;
        }
        this.animation.resume();
    }
    get paused(): boolean {
        return this.animation.paused;
    }

    private onComplete = () => {
        const asArray = (value: string[] | string | undefined) =>
            typeof value === "string" ? [value] : value || [];
        const options = this._args.options;
        tickers.onComplete(this.id, {
            aliasToRemoveAfter: asArray(options?.aliasToRemoveAfter),
            tickerAliasToResume: asArray(options?.tickerAliasToResume),
            tickerIdToResume: asArray(options?.tickerIdToResume),
            stopTicker: false,
        });
    };

    // ---- canvas elements --------------------------------------------------------------------------------------

    private getItemByAlias(alias: string): CanvasBaseInterface<any> | undefined {
        if (!this.canvasElementAliases.includes(alias)) {
            return;
        }
        return canvas.find(alias);
    }

    /**
     * A stand-in for the canvas element with the given alias that Anime.js can animate as a plain object: reads and
     * writes go to the element, found again by alias on every access, so the animation survives the element being
     * replaced (for example by a transition).
     *
     * There is one stand-in per alias, shared by every step of a sequence: Anime.js chains the tweens of the same
     * property only on the same object, so a later step that animates it again starts from where the previous one
     * ended instead of from the value read when the animation was created.
     */
    private createItem(alias: string): CanvasBaseInterface<any> {
        let item = this.items.get(alias);
        if (!item) {
            item = this.createItemProxy(alias);
            this.items.set(alias, item);
        }
        return item;
    }
    private readonly items = new Map<string, CanvasBaseInterface<any>>();

    private createItemProxy(alias: string): CanvasBaseInterface<any> {
        const read = (target: any, p: string) => {
            const axis = axisProperties[p];
            return axis ? target[axis[0]]?.[axis[1]] : target[p];
        };
        return new Proxy(
            { alias },
            {
                // Anime.js keeps its own bookkeeping in symbol-keyed slots on the objects it animates: they stay on the stand-in.
                set: (backing, p, newValue) => {
                    if (typeof p !== "string") {
                        return Reflect.set(backing, p, newValue);
                    }
                    if (this.stopped) {
                        return true;
                    }
                    const target = this.getItemByAlias(alias);
                    if (!target) {
                        return true;
                    }
                    const axis = axisProperties[p];
                    if (axis) {
                        (target as any)[axis[0]][axis[1]] = newValue;
                    } else {
                        (target as any)[p] = newValue;
                    }
                    return true;
                },
                get: (backing, p) => {
                    if (typeof p !== "string") {
                        return Reflect.get(backing, p);
                    }
                    const startState = this.startState;
                    const key = `${alias}.${p}`;
                    if (key in startState) {
                        return startState[key];
                    }
                    const target = this.getItemByAlias(alias);
                    const value = target ? read(target, p) : undefined;
                    if (value === undefined) {
                        // `toString`, `valueOf`, ...: Anime.js may convert the target to a primitive.
                        return p in backing ? Reflect.get(backing, p) : undefined;
                    }
                    startState[key] = value;
                    return value;
                },
                has: (backing, p) => {
                    if (typeof p !== "string") {
                        return Reflect.has(backing, p);
                    }
                    const target = this.getItemByAlias(alias);
                    if (!target) {
                        return false;
                    }
                    const axis = axisProperties[p];
                    return axis ? axis[0] in target : p in target;
                },
            },
        ) as unknown as CanvasBaseInterface<any>;
    }

    // ---- filters ----------------------------------------------------------------------------------------------

    private initFilter(
        args: TArgs,
        options: Pick<TickerOptions, "filter" | "apply" | "cleanup">,
    ) {
        // No live filter (a ticker rebuilt from a save): find it again from `filterRef`.
        const resolved = options.filter
            ? undefined
            : AnimejsTicker.resolveFilterRef(args.filterRef);
        const filter = options.filter ?? resolved;
        const restored =
            !filter && !options.apply && args.valueRef
                ? createFilterTransitionApplier(args.valueRef.alias, args.valueRef.config)
                : undefined;
        const apply = options.apply ?? restored?.apply;
        // Put the restored mask in place right away, before the first render.
        const initialValue = (args.keyframes as { value?: number[] } | undefined)?.value?.[0];
        if (restored && typeof initialValue === "number") {
            try {
                restored.apply(initialValue);
            } catch {
                // No canvas to mask (headless): the ticker still works.
            }
        }
        if (!filter && !apply) {
            throw new PixiError(
                "not_implemented",
                "A filter animation requires either a `filter` instance, an `apply` callback, or a resolvable `filterRef`.",
            );
        }
        this.filter = filter;
        this.apply = apply;
        const detachAlias = resolved && args.filterRef?.detach ? args.filterRef.alias : undefined;
        this.cleanup =
            options.cleanup ??
            restored?.cleanup ??
            (detachAlias && resolved
                ? () => AnimejsTicker.detachFilter(detachAlias, resolved)
                : undefined);
    }

    /** Like `createItem`, for the live filter (no alias lookup: the filter is fixed for the ticker's lifetime). */
    private createFilterItem(): Filter {
        const filter = this.filter as Filter;
        return new Proxy(filter, {
            set: (target, p, newValue) => {
                // Symbol-keyed slots are Anime.js's own bookkeeping: always kept.
                if (typeof p !== "string" || !this.stopped) {
                    (target as any)[p] = newValue;
                }
                return true;
            },
            get: (target, p) => {
                if (typeof p !== "string") {
                    return (target as any)[p];
                }
                const startState = this.startState;
                if (p in startState) {
                    return startState[p];
                }
                const value = (target as any)[p];
                if (value !== undefined && typeof value !== "function") {
                    startState[p] = value;
                }
                return value;
            },
        });
    }

    private static resolveFilterRef(filterRef: TArgs["filterRef"]): Filter | undefined {
        return filterRef
            ? AnimejsTicker.componentFilters(filterRef.alias)[filterRef.index]
            : undefined;
    }

    private static componentFilters(alias: string): Filter[] {
        const filters = canvas.find(alias)?.filters;
        if (!filters) {
            return [];
        }
        return Array.isArray(filters)
            ? [...(filters as readonly Filter[])]
            : [filters as unknown as Filter];
    }

    /** Removes `filter` from the component's filters and destroys it. */
    private static detachFilter(alias: string, filter: Filter): void {
        const component = canvas.find(alias);
        if (component) {
            const remaining = AnimejsTicker.componentFilters(alias).filter((f) => f !== filter);
            component.filters = remaining.length > 0 ? remaining : null;
        }
        filter.destroy();
    }
}
