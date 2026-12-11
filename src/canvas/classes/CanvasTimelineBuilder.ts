import AnimationController from "@canvas/classes/AnimationController";
import type AnimationControls from "@canvas/interfaces/AnimationControls";
import type { CanvasBaseInterface } from "@canvas/interfaces/CanvasBaseInterface";
import type CanvasTimeline from "@canvas/interfaces/CanvasTimeline";
import type { CanvasTimelineStep, SequenceOptions, TimelineSegment } from "@drincs/pixi-vn/animejs";
import { GameUnifier } from "@drincs/pixi-vn/core";
import type { UPDATE_PRIORITY } from "@drincs/pixi-vn/pixi.js";
import type { TimelinePosition } from "animejs";

/** The {@link CanvasTimeline} returned by `canvas.timeline(...)`. */
export default class CanvasTimelineBuilder implements CanvasTimeline {
    private readonly steps: CanvasTimelineStep[] = [];
    constructor(
        private readonly options?: SequenceOptions,
        private readonly priority?: UPDATE_PRIORITY,
    ) {}
    add<T extends CanvasBaseInterface<any>>(
        elements: T | string | (T | string)[],
        parameters: TimelineSegment<T>,
        position?: TimelinePosition,
    ): this {
        const target = (Array.isArray(elements) ? elements : [elements]).map((element) =>
            typeof element === "string" ? element : element.label,
        );
        this.steps.push({
            target: target.length === 1 ? target[0] : target,
            parameters: parameters as TimelineSegment,
            position,
        });
        return this;
    }
    label(name: string, position?: TimelinePosition): this {
        this.steps.push({ label: name, position });
        return this;
    }
    play(): AnimationControls | undefined {
        const id = GameUnifier.timeline(this.steps, this.options, this.priority);
        return id === undefined ? undefined : new AnimationController(id);
    }
}
