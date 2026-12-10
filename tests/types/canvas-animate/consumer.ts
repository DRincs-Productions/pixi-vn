// The public types of canvas.animate and canvas.timeline, against the built declarations.
import { type AnimationControls, canvas } from "@drincs/pixi-vn";

const controls: AnimationControls | undefined = canvas.animate("hero", { x: 600, duration: 1.2, ease: "inOutQuad" });
const id: string | undefined = controls?.id;
const paused: boolean | undefined = controls?.paused;
void id;
void paused;

// The deprecated forms keep returning the ticker id.
const oldForm: string | undefined = canvas.animate("hero", { x: 600 }, { duration: 1.2 });
const sequenceForm: string | undefined = canvas.animate("hero", [[{ x: 600 }, { duration: 0.8 }]]);
void oldForm;
void sequenceForm;

const timeline = canvas
    .timeline({ id: "Intro", loop: 1 })
    .add("liam", { id: "Slide", x: 600, duration: 0.8 })
    .add(["liam", "bird"], { angle: 15, duration: 0.8 }, "<<")
    .label("hit")
    .add("bird", { alpha: 0, duration: 0.4 }, "hit+=0.2");
const played: AnimationControls | undefined = timeline.play();
void played;

// Only plain, savable data: no callbacks on the timeline, no call, sync or set.
// @ts-expect-error
canvas.timeline({ onComplete: () => {} });
// @ts-expect-error
canvas.timeline().call(() => {});
// @ts-expect-error
canvas.timeline().sync;
// @ts-expect-error
canvas.timeline().set;
// @ts-expect-error
controls?.seek(0.5);
