import type {
    AnimationOptions,
    AnimationParameters,
    Keyframes,
    Segment,
    SegmentWithOptions,
    SequenceOptions,
} from "@drincs/pixi-vn/animejs";
import type {
    Application,
    ApplicationOptions,
    ContainerChild,
    Container as PixiContainer,
    Rectangle,
    UPDATE_PRIORITY,
} from "@drincs/pixi-vn/pixi.js";
import type { Devtools } from "@pixi/devtools";
import type AnimationControls from "./AnimationControls";
import type { CanvasBaseInterface } from "./CanvasBaseInterface";
import type CanvasGameState from "./CanvasGameState";
import type CanvasHtmlLayersInterface from "./CanvasHtmlLayersInterface";
import type CanvasTimeline from "./CanvasTimeline";
import type CanvasLayersInterface from "./CanvasLayersInterface";
import type CanvasBaseItemMemory from "./memory/CanvasBaseItemMemory";

export default interface CanvasManagerInterface {
    /**
     * The PIXI Application instance.
     * It not recommended to use this property directly.
     */
    readonly app: Application;
    /**
     * If the manager is initialized.
     */
    readonly isInitialized: boolean;

    /**
     * The width of the canvas.
     */
    readonly width: number;
    /**
     * The height of the canvas.
     */
    readonly height: number;
    /**
     * The screen of the canvas ({@link Application.screen}).
     */
    readonly screen: Rectangle;
    /**
     * Initialize the PixiJS Application and the interface div.
     * This method should be called before any other method.
     * @param element The html element where I will put the canvas. Example: document.body
     * @param width The width of the canvas
     * @param height The height of the canvas
     * @param options The options of PixiJS Application
     * @param devtoolsOptions The options of the devtools. You can read more about it in the [PixiJS Devtools documentation](https://pixijs.io/devtools/docs/plugin/)
     * @example
     * ```ts
     * const body = document.body
     * if (!body) {
     *     throw new Error('body element not found')
     * }
     * await canvas.init(body, {
     *     width: 1920,
     *     height: 1080,
     *     backgroundColor: "#303030"
     * })
     * ```
     */
    init(
        element: HTMLElement,
        options: Partial<ApplicationOptions> & {
            /**
             * The id of the canvas element.
             * @default "pixi-vn-canvas"
             */
            id?: string;
            /**
             * The resize mode of the canvas.
             * @default "contain"
             */
            resizeMode?: "contain" | "none";
        },
        devtoolsOptions?: Devtools,
    ): Promise<void>;
    /**
     * The children of the canvas.
     */
    readonly children: ContainerChild[];
    /**
     * Copy the properties of an old canvas element to a new canvas element.
     * @param oldAlias Old alias
     * @param newAlias New alias
     * @param options The options of the copy.
     * @returns
     */
    copyCanvasElementProperty<T extends CanvasBaseItemMemory>(
        oldAlias: T | CanvasBaseInterface<T> | string,
        newAlias: CanvasBaseInterface<T> | string,
        options?: {
            /**
             * If provided, the properties returned by this function will not be copied from the old canvas element to the new canvas element.
             * @param defaultProperties The default properties that will be ignored.
             * @returns The properties that will be ignored.
             */
            ignoreProperties?: (defaultProperties: string[]) => string[];
        },
    ): Promise<void>;

    /**
     * Add a canvas element to the canvas.
     * If there is a canvas element with the same alias, all "style", zIndex, and {@link TickerBase} will be transferred to the new canvas element,
     * and the old canvas element will be removed.
     * @param alias The alias to identify the component.
     * @param canvasComponent The component to add.
     * @param options The options of the canvas element.
     * @example
     * ```ts
     * const texture = await Assets.load('https://pixijs.com/assets/bunny.png');
     * const sprite = Sprite.from(texture);
     * canvas.add("bunny", sprite);
     * ```
     */
    add(
        alias: string,
        canvasComponent: CanvasBaseInterface<any>,
        options?: {
            /**
             * If there is a canvas element with the same alias, the "style" of the old canvas element will be imported to the new canvas element.
             * @default false
             */
            ignoreOldStyle?: boolean;
            /**
             * The zIndex of the canvas element.
             * @default undefined
             */
            zIndex?: number;
        },
    ): void;
    /**
     * Remove a canvas element from the canvas.
     * And remove all tickers that are not connected to any canvas element.
     * @param alias The alias of the canvas element to be removed.
     * @param options The options of the canvas element.
     * @returns
     * @example
     * ```ts
     * canvas.remove("bunny");
     * ```
     */
    remove(
        alias: string | string[],
        options?: {
            /**
             * If true, the tickers that are connected to the canvas element will not be removed.
             * @default false
             */
            ignoreTickers?: boolean;
        },
    ): void;
    /**
     * Get a canvas element by the alias.
     * @param alias The alias to identify the component.
     * @returns The canvas element. If the component does not exist, it will return `undefined`.
     * @example
     * ```ts
     * const sprite = canvas.find<Sprite>("bunny");
     * ```
     */
    find<T extends CanvasBaseInterface<any>>(alias: string): T | undefined;
    /**
     * Check if a DisplayObject is on the canvas.
     * @param pixiElement The DisplayObject to be checked.
     * @returns If the DisplayObject is on the canvas.
     */
    canvasElementIsOnCanvas<T extends PixiContainer>(pixiElement: T): boolean;
    /**
     * Remove all canvas elements from the canvas.
     */
    removeAll(): void;
    /**
     * Edit the alias of a canvas element. The tickers that are connected to the canvas element will be transferred.
     * @param oldAlias The old alias of the component to edit.
     * @param newAlias The new alias of the component.
     * @param options The options of the canvas element.
     */
    editAlias(
        oldAlias: string,
        newAlias: string,
        options?: {
            /**
             * If true, the tickers that are connected to the canvas element will not be transferred.
             * @default false
             */
            ignoreTickers?: boolean;
        },
    ): void;

    /**
     * Pause the rendering of gameLayer, pause currently running tickers and suspend the
     * `AnimatedSprite`s and videos inside gameLayer (including nested containers).
     * Other layers and the shared PixiJS ticker are not affected.
     *
     * The suspension is temporary and kept apart from the playback requested by the game (like
     * `sound.unsaved.pauseAll()`): for the pixi-vn `AnimatedSprite` and `VideoSprite`, `playing`/`paused`
     * and the saved state keep the requested playback, and `play()`, `stop()`, `gotoAndStop()`, `pause()`,
     * `paused = ...` called while paused take effect on {@link resume} (an explicit stop stays stopped).
     *
     * Elements added to gameLayer while paused are not suspended. Sprites sharing the same video element
     * share its playback and its saved `paused` state, including in other layers.
     * Plain PixiJS `AnimatedSprite`s and video sprites can't keep a requested state apart: they are
     * stopped/paused, and {@link resume} restarts the ones that were playing.
     */
    pause(): void;
    /**
     * Resume the rendering of gameLayer, resume tickers that were paused by {@link pause} and end the
     * suspension of animations and videos, applying their requested playback state: animations and
     * videos stopped before or during the pause stay stopped. Elements removed from gameLayer (or
     * destroyed) while paused are not restarted: such an `AnimatedSprite` is stopped. A video is played
     * again only if a sprite that showed it is still in gameLayer, not destroyed and still showing it.
     */
    resume(): void;
    /**
     * Animate a Pixi’VN component or components with [Anime.js](https://animejs.com/documentation/animation), in the
     * style of Anime.js: the properties to animate and the options in the same object.
     * The Anime.js engine is driven by a PixiJS ticker by default (see the `animationDriver` option of `Game.init`).
     *
     * Pixi’VN will keep track of the animation state of this function.
     * So Pixi’VN will save the animation state in saves.
     * @param components The PixiJS component(s) to animate. This can be a single component, an array of components, or a string representing the component's alias.
     * @param parameters The properties to animate and the options. A property takes the value to reach, or an array
     * of keyframes (`[from, to]`, `[0, 100, 0]`); besides the properties of the component, `pivotX`, `pivotY`,
     * `scaleX` and `scaleY` can be used. The options are the Anime.js timing options (**times in seconds**:
     * `duration`, `delay`, `loop`, `alternate`, `ease`, `spring`, ...) and the Pixi’VN ticker options
     * (`completeOnContinue`, `aliasToRemoveAfter`, ...): every key of `AnimationOptions` is an option.
     * @param priority The priority of the PixiJS ticker. This parameter sets the ticker's priority. @default UPDATE_PRIORITY.NORMAL
     * @returns The controls of the animation (`pause()`, `resume()`, `complete()`, `remove()`, `paused`, and `id`,
     * the id of its ticker), or `undefined` if the animation was not started.
     * @template T The type of Pixi’VN component(s) being animated.
     * @example
     * ```ts
     * const fly = canvas.animate("alien", { x: 300, alpha: [0, 1], duration: 1, ease: "outQuad" });
     * fly?.pause();
     * ```
     */
    animate<T extends CanvasBaseInterface<any>>(
        components: T | string | (string | T)[],
        parameters: AnimationParameters<T>,
        priority?: UPDATE_PRIORITY,
    ): AnimationControls | undefined;
    /**
     * Animate a Pixi’VN component with a sequence of segments, played one after the other with
     * [Anime.js](https://animejs.com/documentation/timeline) (unless a segment sets its own `position`).
     *
     * Pixi’VN will keep track of the animation state of this function.
     * So Pixi’VN will save the animation state in saves.
     * @param components The PixiJS component to animate, or its alias.
     * @param sequence The segments: `[keyframes]` or `[keyframes, options]`, where the options are the Anime.js timing
     * options of the segment (times in seconds) and its `position` on the timeline (`"<<"` starts together with
     * the previous segment, `"+=0.5"` half a second after it ends, a number is the time from the start, ...).
     * @param options The options of the whole timeline (`loop`, `alternate`, ...) and the Pixi’VN ticker options.
     * @param priority The priority of the PixiJS ticker. This parameter sets the ticker's priority. @default UPDATE_PRIORITY.NORMAL
     * @returns The function returns the ID of the ticker created to animate the component(s).
     * @template T The type of Pixi’VN component(s) being animated.
     * @deprecated Use {@link timeline}:
     * `canvas.timeline({ loop: 1 }).add("alien", { x: 300, duration: 0.8 }).add("alien", { alpha: 0, duration: 0.4 }, "<<").play()`.
     */
    animate<T extends CanvasBaseInterface<any>>(
        components: T | string,
        sequence: (Segment<T> | SegmentWithOptions<T>)[],
        options?: SequenceOptions,
        priority?: UPDATE_PRIORITY,
    ): string | undefined;
    /**
     * Animate a Pixi’VN component or components with [Anime.js](https://animejs.com/documentation/animation).
     * The Anime.js engine is driven by a PixiJS ticker by default (see the `animationDriver` option of `Game.init`).
     *
     * Pixi’VN will keep track of the animation state of this function.
     * So Pixi’VN will save the animation state in saves.
     * @param components The PixiJS component(s) to animate. This can be a single component, an array of components, or a string representing the component's alias.
     * @param keyframes This is an object containing the properties to animate and the values to reach: a value, or an
     * array of keyframes (`[from, to]`, `[0, 100, 0]`). Besides the properties of the component, `pivotX`, `pivotY`,
     * `scaleX` and `scaleY` can be used.
     * @param options The animation options: Anime.js timing options (**times in seconds**: `duration`, `delay`,
     * `loop`, `alternate`, `ease`, `spring`, ...) and the Pixi’VN ticker options (`completeOnContinue`,
     * `aliasToRemoveAfter`, ...).
     * @param priority The priority of the PixiJS ticker. This parameter sets the ticker's priority. @default UPDATE_PRIORITY.NORMAL
     * @returns The function returns the ID of the ticker created to animate the component(s).
     * @template T The type of Pixi’VN component(s) being animated.
     * @deprecated Put the options in the same object as the properties:
     * `canvas.animate("alien", { x: 300, alpha: [0, 1], duration: 1, ease: "outQuad" })`. This form does not
     * support `id`: it is ignored.
     */
    animate<T extends CanvasBaseInterface<any>>(
        components: T | string | (string | T)[],
        keyframes: Keyframes<T>,
        options: Omit<AnimationOptions, "id"> | undefined,
        priority?: UPDATE_PRIORITY,
    ): string | undefined;
    /**
     * Creates a timeline of animations on canvas elements, in the style of Anime.js `createTimeline()`: add the
     * steps with `add(elements, { ...properties, ...timing }, position)` and `label(name, position)`, then start it
     * with `play()`, which returns the controls of the timeline.
     *
     * Pixi’VN will keep track of the animation state of the timeline, and save it in saves. For this reason
     * everything is plain data: there is no `call`, `sync` or callback.
     * @param options The options of the whole timeline (`loop`, `alternate`, `playbackRate`, ..., times in seconds)
     * and the Pixi’VN ticker options (`completeOnContinue`, `aliasToRemoveAfter`, ...).
     * @param priority The priority of the PixiJS ticker. @default UPDATE_PRIORITY.NORMAL
     * @example
     * ```ts
     * const intro = canvas
     *     .timeline({ loop: 1 })
     *     .add("liam", { x: 600, duration: 0.8 })
     *     .add("liam", { angle: 15, duration: 0.8 }, "<<")
     *     .play();
     * intro?.pause();
     * ```
     */
    timeline(options?: SequenceOptions, priority?: UPDATE_PRIORITY): CanvasTimeline;
    /* Layers Methods */

    /**
     * Namespace for operations on canvas layers.
     */
    readonly layers: CanvasLayersInterface;
    /**
     * Namespace for operations on canvas HTML layers.
     */
    readonly htmlLayers: CanvasHtmlLayersInterface;

    /* Other Methods */

    /**
     * Extract the canvas as an image.
     * @returns The image as a base64 string.
     */
    extractImage(): Promise<string>;

    /**
     * Clear the canvas and the tickers.
     */
    clear(): void;

    /* Export and Import Methods */

    /**
     * Export the canvas and the tickers to an object.
     * @returns The object.
     */
    export(): CanvasGameState;
    /**
     * Restore the canvas and the tickers from an object.
     * @param data The object.
     */
    restore(data: object): Promise<void>;
}
