/**
 * Controls a running animation, like the object Anime.js returns from `animate()` and `createTimeline()`, but
 * through the Pixi'VN ticker of the animation: pausing, resuming and completing it are saved with the game state.
 * It is returned by `canvas.animate(elements, { ...properties, ...options })` and by `canvas.timeline(...).play()`.
 * @example
 * const lift = canvas.animate("hero", { y: 180, duration: 1.2 });
 * lift?.pause();
 * lift?.resume();
 * await lift?.complete();
 */
export default interface AnimationControls {
    /** The id of the ticker that runs the animation (the one used by `tickers.*`). */
    readonly id: string;
    /** `true` while the animation is paused (`tickers.find(id)?.paused`). */
    readonly paused: boolean;
    /** Pauses the animation (`tickers.pause({ id })`). */
    pause(): this;
    /** Resumes the animation (`tickers.resume({ id })`). */
    resume(): this;
    /** Jumps to the end of the animation and runs its completion (`tickers.forceCompletion(id)`). */
    complete(): Promise<void>;
    /** Stops the animation and removes its ticker, without completing it (`tickers.remove(id)`). */
    remove(): void;
}
