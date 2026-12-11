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

// Entrance transitions: (target, props, priority), target = alias or { alias, component }.
import { type TransitionTarget, transitions, UPDATE_PRIORITY } from "@drincs/pixi-vn";

const target: TransitionTarget = { alias: "liam", component: "liam-happy" };
const moved: Promise<string[] | undefined> = transitions.moveIn(target, { id: "intro - moveIn - liam enters", duration: 0.5 });
void moved;
void transitions.moveIn("liam", { direction: "left" });
void transitions.zoomIn({ alias: "cg", component: { value: ["sky", "liam"], options: { xAlign: 0.5 } } });
void transitions.glitchIn({ alias: "owl" }, { strength: 40 }, UPDATE_PRIORITY.HIGH);
// The deprecated form still compiles.
void transitions.moveIn("liam", "liam-happy", { direction: "left" });
// @ts-expect-error `alias` is required in the object form.
void transitions.moveIn({ component: "liam-happy" });
// @ts-expect-error a transition's own props are checked in the 2nd argument.
void transitions.moveIn("liam", { direction: "diagonal" });
