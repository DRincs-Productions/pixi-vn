import type AnimationControls from "@canvas/interfaces/AnimationControls";
import { tickers } from "@drincs/pixi-vn/tickers";

/** {@link AnimationControls} of a ticker: it keeps only the ticker id, so it stays valid after a save is loaded. */
export default class AnimationController implements AnimationControls {
    constructor(readonly id: string) {}
    get paused(): boolean {
        return tickers.find(this.id)?.paused ?? false;
    }
    pause(): this {
        tickers.pause({ id: this.id });
        return this;
    }
    resume(): this {
        tickers.resume({ id: this.id });
        return this;
    }
    complete(): Promise<void> {
        return tickers.forceCompletion(this.id);
    }
    remove(): void {
        tickers.remove(this.id);
    }
}
