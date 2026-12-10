import CanvasManagerStatic from "@canvas/CanvasManagerStatic";
import AnimationController from "@canvas/classes/AnimationController";
import CanvasTimelineBuilder from "@canvas/classes/CanvasTimelineBuilder";
import RegisteredCanvasComponents, {
    setMemoryContainer,
} from "@canvas/decorators/canvas-element-decorator";
import { importCanvasElementOrReport } from "@canvas/functions/canvas-import-utility";
import { exportCanvasElement, getMemoryContainer } from "@canvas/functions/canvas-memory-utility";
import {
    getVideoElement,
    isSystemPausable,
    type SystemPausable,
    systemPausedVideos,
} from "@canvas/functions/media-system-pause";
import type AnimationControls from "@canvas/interfaces/AnimationControls";
import type { CanvasBaseInterface } from "@canvas/interfaces/CanvasBaseInterface";
import type CanvasGameState from "@canvas/interfaces/CanvasGameState";
import type CanvasHtmlLayersInterface from "@canvas/interfaces/CanvasHtmlLayersInterface";
import type CanvasLayersInterface from "@canvas/interfaces/CanvasLayersInterface";
import type CanvasManagerInterface from "@canvas/interfaces/CanvasManagerInterface";
import type CanvasTimeline from "@canvas/interfaces/CanvasTimeline";
import type CanvasBaseItemMemory from "@canvas/interfaces/memory/CanvasBaseItemMemory";
import { CANVAS_APP_GAME_LAYER_ALIAS } from "@constants";
import { GameUnifier, PixiError } from "@drincs/pixi-vn/core";
import type {
    AnimationOptions,
    AnimationParameters,
    Keyframes,
    Segment,
    SegmentWithOptions,
    SequenceOptions,
} from "@drincs/pixi-vn/animejs";
import type {
    AnimatedSprite as PixiAnimatedSprite,
    ApplicationOptions,
    ImageLike,
    Container as PixiContainer,
    Sprite as PixiSprite,
    UPDATE_PRIORITY,
} from "@drincs/pixi-vn/pixi.js";
import { default as PIXI } from "@drincs/pixi-vn/pixi.js";
import {
    RegisteredTickers,
    runTickersSequence,
    tickers,
    TickersManagerStatic,
} from "@drincs/pixi-vn/tickers";
import type { Devtools } from "@pixi/devtools";
import { createExportableElement } from "@utils/export-utility";
import { logger } from "@utils/log-utility";

/**
 * This class is responsible for managing the canvas, the tickers, the events, and the window size and the children of the window.
 */
export default class CanvasManager implements CanvasManagerInterface {
    private tickersPausedByGameLayerRender: string[] = [];
    /** The pixi-vn `AnimatedSprite`s suspended by {@link pause} (see `AnimatedSprite.systemPaused`). */
    private animatedSpritesSuspendedByGameLayerRender: (PixiAnimatedSprite & SystemPausable)[] = [];
    /** The plain PixiJS `AnimatedSprite`s stopped by {@link pause}: they can't keep a requested state apart. */
    private pixiAnimatedSpritesStoppedByGameLayerRender: PixiAnimatedSprite[] = [];

    get app() {
        return CanvasManagerStatic.app;
    }
    get isInitialized() {
        return CanvasManagerStatic._isInitialized;
    }
    get width() {
        return CanvasManagerStatic.canvasWidth;
    }
    get height() {
        return CanvasManagerStatic.canvasHeight;
    }
    get screen() {
        return this.app.screen;
    }

    public async init(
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
    ): Promise<void> {
        return await CanvasManagerStatic.init(element, options, devtoolsOptions);
    }

    /* Edit Canvas Elements Methods */

    get children() {
        return CanvasManagerStatic.gameLayer.children;
    }
    async copyCanvasElementProperty<T extends CanvasBaseItemMemory>(
        oldAlias: T | CanvasBaseInterface<T> | string,
        newAlias: CanvasBaseInterface<T> | string,
        options: {
            ignoreProperties?: (defaultProperties: string[]) => string[];
        } = {},
    ) {
        const defaultPropertiesWhichCanBeIgnored = [
            "isRenderGroup",
            "scale",
            "visible",
            "boundsArea",
            "text",
            "resolution",
            "style",
            "height",
            "width",
        ];
        const { ignoreProperties = (defaultProperties) => defaultProperties } = options;
        if (typeof newAlias === "string") {
            const element = this.find(newAlias);
            if (element) {
                newAlias = element;
            } else {
                logger.error(`Canvas element ${newAlias} not found`);
                return;
            }
        }
        if (typeof oldAlias === "string") {
            const element = this.find(oldAlias);
            if (element) {
                oldAlias = element;
            } else {
                logger.error(`Canvas element ${oldAlias} not found`);
                return;
            }
        }
        if (oldAlias instanceof PIXI.Container) {
            oldAlias = oldAlias.memory;
        }
        const propertiesToIgnore = ignoreProperties(defaultPropertiesWhichCanBeIgnored);
        const clonedOldAlias = { ...(oldAlias as T) };
        propertiesToIgnore.forEach((property) => {
            if (property in clonedOldAlias) {
                delete clonedOldAlias[property as keyof T];
            }
        });
        await RegisteredCanvasComponents.copyProperty(newAlias.pixivnId, newAlias, clonedOldAlias);
    }
    public add(
        alias: string,
        canvasComponent: CanvasBaseInterface<any>,
        options: {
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
        } = {},
    ) {
        if (alias === CANVAS_APP_GAME_LAYER_ALIAS) {
            logger.error(`The alias ${CANVAS_APP_GAME_LAYER_ALIAS} is reserved`);
            return;
        }

        const oldCanvasElement = this.find(alias);

        const ignoreOldStyle = options?.ignoreOldStyle;
        if (oldCanvasElement && !ignoreOldStyle) {
            this.copyCanvasElementProperty(oldCanvasElement, canvasComponent);
        }

        const { zIndex = oldCanvasElement?.parent?.getChildIndex(oldCanvasElement) } = options;
        if (oldCanvasElement && !this.canvasElementIsOnCanvas(oldCanvasElement)) {
            logger.error(
                `The canvas element ${alias} exist in the memory but it is not on the canvas, so the zIndex is not set`,
            );
        } else if (oldCanvasElement) {
            this.remove(alias, { ignoreTickers: true });
        }

        if (zIndex !== undefined) {
            canvasComponent.label = alias;
            CanvasManagerStatic.gameLayer.addChildAt(canvasComponent, zIndex);
        } else {
            canvasComponent.label = alias;
            CanvasManagerStatic.gameLayer.addChild(canvasComponent);
        }
    }
    public remove(
        alias: string | string[],
        options: {
            /**
             * If true, the tickers that are connected to the canvas element will not be removed.
             * @default false
             */
            ignoreTickers?: boolean;
        } = {},
    ) {
        if (alias === CANVAS_APP_GAME_LAYER_ALIAS) {
            logger.error(`The alias ${CANVAS_APP_GAME_LAYER_ALIAS} is reserved`);
            return;
        }
        const ignoreTickers = options.ignoreTickers;
        if (typeof alias === "string") {
            alias = [alias];
        }
        alias.forEach((alias) => {
            CanvasManagerStatic.gameLayer.getChildrenByLabel(alias).forEach((canvasComponent) => {
                CanvasManagerStatic.gameLayer.removeChild(canvasComponent);
                !ignoreTickers && tickers.unlinkComponent(alias);
            });
        });
    }
    public find<T extends CanvasBaseInterface<any>>(alias: string): T | undefined {
        if (alias === CANVAS_APP_GAME_LAYER_ALIAS) {
            return CanvasManagerStatic.gameLayer as T;
        }
        const canvasComponent = CanvasManagerStatic.gameLayer.getChildByLabel(alias);
        if (canvasComponent) {
            return canvasComponent as T;
        }
        return undefined;
    }
    public canvasElementIsOnCanvas<T extends PixiContainer>(pixiElement: T) {
        return CanvasManagerStatic.gameLayer.children.includes(pixiElement);
    }
    public removeAll() {
        CanvasManagerStatic.gameLayer.removeChildren();
    }
    public editAlias(
        oldAlias: string,
        newAlias: string,
        options: {
            /**
             * If true, the tickers that are connected to the canvas element will not be transferred.
             * @default false
             */
            ignoreTickers?: boolean;
        } = {},
    ) {
        const canvasComponent = this.find(oldAlias);
        if (canvasComponent) {
            canvasComponent.label = newAlias;
        }
        !options.ignoreTickers && tickers.transfer(oldAlias, newAlias, "move");
    }

    pause() {
        if (CanvasManagerStatic.gameLayer.renderable === false) {
            return;
        }
        CanvasManagerStatic.gameLayer.renderable = false;
        this.pauseTickersInternal();
        this.releaseMediaSuspension();
        this.suspendMedia(CanvasManagerStatic.gameLayer);
    }
    private pauseTickersInternal() {
        this.tickersPausedByGameLayerRender = tickers.pause({
            id: Array.from(TickersManagerStatic._currentTickers.keys()),
        });
    }
    private resumeTickersInternal() {
        const tickerIdsToResume = this.tickersPausedByGameLayerRender.filter((id) =>
            TickersManagerStatic._currentTickers.has(id),
        );
        if (tickerIdsToResume.length > 0) {
            tickers.resume({ id: tickerIdsToResume });
        }
        this.tickersPausedByGameLayerRender = [];
    }
    /**
     * Suspend the animations and videos of `container` (nested ones included). The suspension is kept
     * apart from the playback requested by the game, like `sound.unsaved.pauseAll()` does.
     */
    private suspendMedia(container: PixiContainer) {
        for (const child of container.children ?? []) {
            if (child instanceof PIXI.AnimatedSprite) {
                if (isSystemPausable(child)) {
                    child.systemPaused = true;
                    this.animatedSpritesSuspendedByGameLayerRender.push(child);
                } else if (child.playing) {
                    child.stop();
                    this.pixiAnimatedSpritesStoppedByGameLayerRender.push(child);
                }
            }
            if (child instanceof PIXI.Sprite) {
                this.suspendVideo(child);
            }
            this.suspendMedia(child);
        }
    }
    private suspendVideo(sprite: PixiSprite) {
        const video = getVideoElement(sprite.texture);
        if (!video) {
            return;
        }
        const suspended = systemPausedVideos.get(video);
        if (suspended) {
            suspended.sprites.push(sprite);
            return;
        }
        // Even a paused video is tracked, so a `VideoSprite.play()` called while paused is kept for resume()
        systemPausedVideos.set(video, { play: !video.paused, sprites: [sprite] });
        if (!video.paused) {
            video.pause();
        }
    }
    /**
     * End the suspension of {@link suspendMedia} without playing anything: the pixi-vn `AnimatedSprite`s
     * still in gameLayer go back to their own `playing` state, the ones removed meanwhile are stopped
     * (so they don't restart off-screen on the shared ticker), the tracked videos stay as they are.
     */
    private releaseMediaSuspension() {
        this.animatedSpritesSuspendedByGameLayerRender.forEach((sprite) => {
            if (!sprite.destroyed && !this.isInGameLayer(sprite)) {
                sprite.stop();
            }
            sprite.systemPaused = false;
        });
        this.animatedSpritesSuspendedByGameLayerRender = [];
        this.pixiAnimatedSpritesStoppedByGameLayerRender = [];
        systemPausedVideos.clear();
    }
    private isInGameLayer(element: PixiContainer) {
        for (let parent = element.parent; parent; parent = parent.parent) {
            if (parent === CanvasManagerStatic.gameLayer) {
                return true;
            }
        }
        return false;
    }
    resume() {
        if (CanvasManagerStatic.gameLayer.renderable === true) {
            return;
        }
        CanvasManagerStatic.gameLayer.renderable = true;
        this.resumeTickersInternal();
        this.pixiAnimatedSpritesStoppedByGameLayerRender.forEach((sprite) => {
            if (!sprite.destroyed && this.isInGameLayer(sprite)) {
                sprite.play();
            }
        });
        const videosToPlay = Array.from(systemPausedVideos).filter(
            ([video, { play, sprites }]) =>
                play &&
                sprites.some(
                    (sprite) =>
                        !sprite.destroyed &&
                        getVideoElement(sprite.texture) === video &&
                        this.isInGameLayer(sprite),
                ),
        );
        // Released first, so a VideoSprite.play()/pause() called from here on acts on the video directly
        this.releaseMediaSuspension();
        videosToPlay.forEach(([video]) => {
            // AbortError: play() interrupted by a later pause()
            video.play().catch((e) => {
                if (e?.name !== "AbortError") {
                    logger.warn("Unable to resume a video paused by canvas.pause()", e);
                }
            });
        });
    }
    animate<T extends CanvasBaseInterface<any>>(
        components: T | string | (string | T)[],
        parameters: AnimationParameters<T>,
        priority?: UPDATE_PRIORITY,
    ): AnimationControls | undefined;
    /** @deprecated Use `canvas.timeline(options).add(components, { ...keyframes, ...timing }, position).play()`. */
    animate<T extends CanvasBaseInterface<any>>(
        components: T | string,
        sequence: (Segment<T> | SegmentWithOptions<T>)[],
        options?: SequenceOptions,
        priority?: UPDATE_PRIORITY,
    ): string | undefined;
    /** @deprecated Put the options in the same object as the properties: `canvas.animate(components, { ...keyframes, ...options }, priority)`. */
    animate<T extends CanvasBaseInterface<any>>(
        components: T | string | (string | T)[],
        keyframes: Keyframes<T>,
        options: Omit<AnimationOptions, "id"> | undefined,
        priority?: UPDATE_PRIORITY,
    ): string | undefined;
    animate<T extends CanvasBaseInterface<any>>(
        components: T | string | (string | T)[],
        parameters: AnimationParameters<T> | (Segment<T> | SegmentWithOptions<T>)[],
        optionsOrPriority?: AnimationOptions | SequenceOptions | UPDATE_PRIORITY,
        priority?: UPDATE_PRIORITY,
    ): AnimationControls | string | undefined {
        const id = GameUnifier.animate(components, parameters, optionsOrPriority, priority);
        // Only the current form returns the controls: the deprecated ones keep returning the ticker id.
        const deprecatedForm = Array.isArray(parameters) || typeof optionsOrPriority === "object";
        return deprecatedForm || id === undefined ? id : new AnimationController(id);
    }
    timeline(options?: SequenceOptions, priority?: UPDATE_PRIORITY): CanvasTimeline {
        return new CanvasTimelineBuilder(options, priority);
    }

    /* Layers Methods */

    private addLayerInternal(label: string, layer: PixiContainer) {
        if (label === CANVAS_APP_GAME_LAYER_ALIAS) {
            logger.error(`The alias ${CANVAS_APP_GAME_LAYER_ALIAS} is reserved`);
            return;
        }
        layer.label = label;
        return CanvasManagerStatic.app.stage.addChild(layer);
    }

    private getLayerInternal(label: string) {
        return CanvasManagerStatic.app.stage.getChildByLabel(label);
    }

    private removeLayerInternal(label: string) {
        const child = CanvasManagerStatic.app.stage.getChildByLabel(label);
        if (child) {
            CanvasManagerStatic.app.stage.removeChild(child);
        }
    }

    private addHtmlLayerInternal(
        id: string,
        element: HTMLElement,
        style?: Partial<Pick<CSSStyleDeclaration, "position" | "pointerEvents" | "userSelect">>,
    ) {
        return CanvasManagerStatic.addHtmlLayer(id, element, style);
    }
    private removeHtmlLayerInternal(id: string) {
        return CanvasManagerStatic.removeHtmlLayer(id);
    }
    private getHtmlLayerInternal(id: string): HTMLElement | undefined {
        return CanvasManagerStatic.getHtmlLayer(id);
    }

    public readonly layers: CanvasLayersInterface = {
        get gameLayer() {
            return CanvasManagerStatic.gameLayer;
        },
        add: (label, layer) => this.addLayerInternal(label, layer),
        get: (label) => this.getLayerInternal(label),
        remove: (label) => this.removeLayerInternal(label),
    };

    public readonly htmlLayers: CanvasHtmlLayersInterface = {
        add: (id, element, style) => this.addHtmlLayerInternal(id, element, style),
        get: (id) => this.getHtmlLayerInternal(id),
        remove: (id) => this.removeHtmlLayerInternal(id),
    };

    /* Other Methods */

    async extractImage() {
        // Only the rendering is needed: the paused tickers, animations and videos are left untouched
        const wasPaused = CanvasManagerStatic.gameLayer.renderable === false;
        CanvasManagerStatic.gameLayer.renderable = true;
        let imagePromise: Promise<ImageLike>;
        try {
            imagePromise = this.app.renderer.extract.image(this.app.stage);
        } finally {
            if (wasPaused) {
                CanvasManagerStatic.gameLayer.renderable = false;
            }
        }
        const image = await imagePromise;
        return image.src;
    }

    clear() {
        this.tickersPausedByGameLayerRender = [];
        tickers.removeAll();
        this.removeAll();
        // After removeAll(), so the suspended animations are stopped instead of restarting off-screen
        this.releaseMediaSuspension();
    }

    /* Export and Import Methods */

    public export(): CanvasGameState {
        // The paused tickers are saved as running. The animations and videos already save their
        // requested playback state (`AnimatedSprite.playing`, `VideoSprite` `paused`), not the suspension.
        const shouldRePause = CanvasManagerStatic.gameLayer.renderable === false;
        if (shouldRePause) {
            this.resumeTickersInternal();
        }
        try {
            const currentElements: { [alias: string]: CanvasBaseItemMemory } = {};
            this.children.forEach((child) => {
                if (child.label) {
                    currentElements[child.label] = exportCanvasElement(child);
                }
            });
            return {
                tickers: createExportableElement(
                    TickersManagerStatic.currentTickersWithoutCreatedBySteps(),
                ),
                tickersSteps: createExportableElement(
                    TickersManagerStatic.currentTickersSequence(),
                ),
                elements: createExportableElement(currentElements),
                // The system pause (`renderable: false`) is not part of the game state
                stage: createExportableElement({
                    ...getMemoryContainer(CanvasManagerStatic.gameLayer),
                    ...(shouldRePause && { renderable: true }),
                }),
                elementAliasesOrder: createExportableElement(
                    CanvasManagerStatic.childrenAliasesOrder,
                ),
                tickersToCompleteOnStepEnd: createExportableElement(
                    TickersManagerStatic._tickersToCompleteOnStepEnd,
                ),
            };
        } finally {
            if (shouldRePause) {
                this.pauseTickersInternal();
            }
        }
    }
    public async restore(data: object) {
        this.clear();
        try {
            if (Object.hasOwn(data, "elements") && Object.hasOwn(data, "elementAliasesOrder")) {
                const elementAliasesOrder = (data as CanvasGameState).elementAliasesOrder;
                const elements: {
                    [alias: string]: CanvasBaseInterface<any> | undefined;
                } = {};
                // An element that can't be created is skipped (and reported to the error handlers)
                // without preventing the rest of the canvas from being restored.
                const promises = Object.entries((data as CanvasGameState).elements).map(
                    async ([alias, element]) => {
                        elements[alias] = await importCanvasElementOrReport(element);
                    },
                );
                await Promise.all(promises);
                elementAliasesOrder.forEach((alias) => {
                    const element = elements[alias];
                    element && this.add(alias, element);
                });
            } else {
                logger.error(
                    "The data does not have the properties elementAliasesOrder and elements",
                );
                return;
            }
            if (Object.hasOwn(data, "stage") && Object.hasOwn(data, "stage")) {
                setMemoryContainer(CanvasManagerStatic.gameLayer, (data as CanvasGameState).stage, {
                    ignoreScale: true,
                });
            } else {
                logger.error("The data does not have the properties stage");
            }
            if (Object.hasOwn(data, "tickers")) {
                const tickersData = (data as CanvasGameState).tickers;
                for (const [oldId, t] of Object.entries(tickersData)) {
                    const aliases: string[] = t.canvasElementAliases;
                    if (aliases.length !== 0) {
                        const ticker = RegisteredTickers.getInstance(t.id, t.args, {
                            duration: t.duration,
                            priority: t.priority,
                            id: oldId,
                            canvasElementAliases: aliases,
                        });
                        if (ticker) {
                            ticker.canvasElementAliases = aliases;
                            tickers.add(aliases, ticker);
                            // TODO: it should be paused even before starting
                            // TODO: All tickets should be started at the same time and not wait for the previous one to initialize.
                            if (t.paused) {
                                ticker.pause();
                            }
                        } else {
                            await GameUnifier.runOnError(
                                new PixiError(
                                    "unregistered_element",
                                    `The ticker ${t.id} could not be created`,
                                ),
                                {},
                            );
                        }
                    }
                }
            }
            if (Object.hasOwn(data, "tickersSteps")) {
                const tickersSteps = (data as CanvasGameState).tickersSteps;
                Object.entries(tickersSteps).forEach(([alias, steps]) => {
                    TickersManagerStatic._currentTickersSequence.set(
                        alias,
                        new Map(Object.entries(steps)),
                    );
                    Object.keys(steps).forEach((key) => {
                        runTickersSequence(alias, key);
                    });
                });
            }
            if (Object.hasOwn(data, "tickersToCompleteOnStepEnd")) {
                const tickersToCompleteOnStepEnd = (data as CanvasGameState)
                    .tickersToCompleteOnStepEnd;
                const tikersIds = tickersToCompleteOnStepEnd.tikersIds;
                const stepAlias = tickersToCompleteOnStepEnd.stepAlias.map((t) => ({
                    id: t.id,
                    alias: t.alias,
                }));
                TickersManagerStatic._tickersToCompleteOnStepEnd.tikersIds.length = 0;
                TickersManagerStatic._tickersToCompleteOnStepEnd.tikersIds.push(...tikersIds);
                TickersManagerStatic._tickersToCompleteOnStepEnd.stepAlias.length = 0;
                TickersManagerStatic._tickersToCompleteOnStepEnd.stepAlias.push(...stepAlias);
            }
        } catch (e) {
            logger.error("Error importing data", e);
        }
    }
}
