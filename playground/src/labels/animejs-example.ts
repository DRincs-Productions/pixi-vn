import {
    animate,
    animejs,
    getAnimejsDriver,
    setAnimejsDriver,
    timeline,
} from "@drincs/pixi-vn/animejs";
import { type AnimationControls, Assets, canvas, showImage } from "@drincs/pixi-vn/canvas";
import { narration } from "@drincs/pixi-vn/narration";
import { default as PIXI } from "@drincs/pixi-vn/pixi.js";
import { registerTestLabel } from "./registry";
import { stripedTriangleSvg } from "./targets";

const CATEGORY = "Animejs";
const a = "animejs-example-a";
const b = "animejs-example-b";

/** Shows the two striped triangles side by side, ready to be animated. */
async function showTargets() {
    const targets = [
        [a, stripedTriangleSvg("#ef8354", "#2f6690")],
        [b, stripedTriangleSvg("#6ab04c", "#8e44ad")],
    ];
    for (const [alias, svg] of targets) {
        if (!Assets.resolver.hasKey(alias)) {
            Assets.add({ alias, src: `data:image/svg+xml,${encodeURIComponent(svg)}` });
        }
    }
    canvas.clear();
    await showImage(a, undefined, { x: canvas.width * 0.3, y: canvas.height / 2, anchor: 0.5 });
    await showImage(b, undefined, { x: canvas.width * 0.7, y: canvas.height / 2, anchor: 0.5 });
}

registerTestLabel(
    "animejs-editor",
    "Animejs: canvas.animate editable with the AnimatorKit editor",
    [
        async () => {
            await showTargets();
            // The id in the same object as the properties and the options makes the call editable with AnimatorKit.
            canvas.animate(a, { id: "Playground triangle lift", y: 180, duration: 1.2, ease: "linear" });
            narration.dialogue = {
                text: "The orange triangle moves to y=180 in 1.2 s. With the AnimatorKit editor loaded, the animation is listed as 'Playground triangle lift' and its Save edits this call.",
            };
        },
    ],
    CATEGORY,
);

registerTestLabel(
    "animejs-animate-example",
    "Animejs: animate (move, rotate, scale, spring)",
    [
        async () => {
            await showTargets();
            narration.dialogue = {
                text: "Two striped triangles are on the canvas. Continue to run animejs.animate on both (x, angle, scaleX): 1.5 s with an outQuad ease.",
            };
        },
        () => {
            animejs.animate(
                [a, b],
                {
                    y: canvas.height * 0.25,
                    angle: 360,
                    scaleX: 0.6,
                    duration: 1.5,
                    ease: "outQuad",
                },
            );
            narration.dialogue = {
                text: "Both triangles should move up, rotate once and shrink horizontally (scaleX is mapped to scale.x). Continue to run a spring on the first one.",
            };
        },
        () => {
            animejs.animate(a, { x: canvas.width * 0.5, spring: { bounce: 0.6 } });
            narration.dialogue = {
                text: "The first triangle should move to the center and overshoot a little before settling (spring ease; the duration is the one of the spring). Continue to loop the second one.",
            };
        },
        () => {
            animejs.animate(
                b,
                {
                    alpha: [1, 0.2],
                    duration: 0.6,
                    ease: "inOutSine",
                    loop: true,
                    alternate: true,
                },
            );
            narration.dialogue = {
                text: "The second triangle should fade in and out forever (loop: true + alternate). Close this label to go back to the menu.",
            };
        },
    ],
    CATEGORY,
);

registerTestLabel(
    "animejs-sequence-example",
    "Animejs: sequence (timeline with positions and labels)",
    [
        async () => {
            await showTargets();
            narration.dialogue = {
                text: "Continue to run animejs.sequence: the first triangle moves right, then (label 'together') both rotate at the same time.",
            };
        },
        () => {
            animejs.sequence([
                {
                    target: a,
                    keyframes: { x: canvas.width * 0.45 },
                    options: { duration: 0.8, ease: "inOutQuad" },
                },
                { label: "together" },
                {
                    target: a,
                    keyframes: { angle: 180 },
                    options: { duration: 0.8, ease: "linear" },
                    position: "together",
                },
                {
                    target: b,
                    keyframes: { angle: -180 },
                    options: { duration: 0.8, ease: "linear" },
                    position: "<<",
                },
            ]);
            narration.dialogue = {
                text: "A moves first (0.8 s); then A rotates +180° and B rotates -180° together (0.8 s). Close this label to go back to the menu.",
            };
        },
    ],
    CATEGORY,
);

let intro: AnimationControls | undefined;

registerTestLabel(
    "animejs-canvas-animate-example",
    "Animejs: canvas.animate, canvas.timeline and their controls",
    [
        async () => {
            await showTargets();
            narration.dialogue = {
                text: "canvas.animate now uses Anime.js (times still in seconds). Continue to move both triangles up and fade them to 0.4 (1 s, outQuad).",
            };
        },
        () => {
            canvas.animate([a, b], { y: canvas.height * 0.3, alpha: 0.4, duration: 1, ease: "outQuad" });
            narration.dialogue = {
                text: "Both triangles should rise and fade to 0.4 together. Continue to play a canvas.timeline on both triangles.",
            };
        },
        () => {
            intro = canvas
                .timeline({ loop: 3, alternate: true })
                .add(a, { x: canvas.width * 0.5, duration: 0.6, ease: "inOutQuad" })
                .add(a, { angle: 180, duration: 0.6, ease: "linear" }, "<<")
                .label("hit")
                .add(b, { alpha: 1, scaleX: 1.5, duration: 0.4 }, "hit+=0.2")
                .add([a, b], { y: canvas.height * 0.5, duration: 1 })
                .play();
            narration.dialogue = {
                text: "Expected, back and forth 4 times: the first triangle moves to the center while rotating 180° (0.6 s); 0.2 s later the second gets opaque and wider (0.4 s); then both move down to the middle (1 s). Continue to pause it.",
            };
        },
        () => {
            intro?.pause();
            narration.dialogue = {
                text: `Paused through the controls returned by play() (paused: ${intro?.paused}, ticker id: ${intro?.id}). Both triangles should be still. Continue to resume.`,
            };
        },
        () => {
            intro?.resume();
            narration.dialogue = {
                text: `Resumed (paused: ${intro?.paused}). Continue to complete it.`,
            };
        },
        async () => {
            await intro?.complete();
            narration.dialogue = {
                text: "complete() jumped to the end of the timeline. Close this label to go back to the menu.",
            };
        },
    ],
    CATEGORY,
);

registerTestLabel(
    "animejs-timeline-example",
    "Animejs: timeline (declarative steps: add, label, call, timer, sync)",
    [
        async () => {
            await showTargets();
            narration.dialogue = {
                text: "Continue to run timeline(): A moves right (0.8 s); at label 'spin' A rotates while B is synced in to shrink; a call turns B red; after a 0.5 s timer A goes back.",
            };
        },
        () => {
            const spriteA = canvas.find(a);
            const spriteB = canvas.find(b);
            if (!spriteA || !spriteB) {
                return;
            }
            const shrinkB = animate(spriteB.scale, {
                x: 0.5,
                y: 0.5,
                duration: 0.8,
                ease: "inOutQuad",
                autoplay: false,
            });
            timeline([
                { targets: spriteA, parameters: { x: canvas.width * 0.5, duration: 0.8, ease: "inOutQuad" } },
                { label: "spin" },
                {
                    targets: spriteA,
                    parameters: { rotation: Math.PI * 2, duration: 0.8, ease: "linear" },
                    position: "spin",
                },
                { sync: shrinkB, position: "spin" },
                {
                    call: () => {
                        spriteB.tint = 0xff0000;
                    },
                },
                { timer: { duration: 0.5 } },
                { targets: spriteA, parameters: { x: canvas.width * 0.3, duration: 0.8, ease: "inOutQuad" } },
            ]);
            narration.dialogue = {
                text: "Expected: A moves to the center, then A spins once while B shrinks to half, B turns red, a 0.5 s pause, A moves back left (about 2.9 s in all). Not saved by Pixi'VN. Close this label to go back to the menu.",
            };
        },
    ],
    CATEGORY,
);

registerTestLabel(
    "animejs-filter-example",
    "Animejs: animateFilter (live filter and plain value)",
    [
        async () => {
            await showTargets();
            narration.dialogue = {
                text: "Continue to animate the strength of a BlurFilter on the first triangle (0 → 12, 1.5 s). The filter is removed when it ends.",
            };
        },
        () => {
            const element = canvas.find(a);
            if (!element) {
                return;
            }
            const filter = new PIXI.BlurFilter({ strength: 0 });
            element.filters = [filter];
            animejs.animateFilter(
                a,
                filter,
                { strength: 12 },
                { duration: 1.5, ease: "inQuad" },
                undefined,
                undefined,
                () => {
                    element.filters = [];
                    filter.destroy();
                },
            );
            narration.dialogue = {
                text: "The first triangle should get blurrier and then become sharp again when the filter is detached. Continue to animate a plain number.",
            };
        },
        () => {
            animejs.animateFilter(
                b,
                undefined,
                { value: [0, 1] },
                { duration: 1.5, ease: "linear" },
                undefined,
                (value) => {
                    const element = canvas.find(b);
                    if (element) {
                        element.alpha = 1 - value;
                    }
                },
            );
            narration.dialogue = {
                text: "The second triangle should fade out through an `apply` callback driven by a plain 0 → 1 value. Close this label to go back to the menu.",
            };
        },
    ],
    CATEGORY,
);

registerTestLabel(
    "animejs-driver-example",
    "Animejs: driver modes (pixi, animejs, pixi-auto)",
    [
        async () => {
            await showTargets();
            narration.dialogue = {
                text: `Current driver: ${JSON.stringify({ mode: getAnimejsDriver().mode })}. Continue to run an animation with each mode in turn (pixi, then animejs, then pixi-auto). The movement should look the same in all of them.`,
            };
        },
        () => {
            setAnimejsDriver({ mode: "pixi" });
            animejs.animate(
                a,
                {
                    x: [canvas.width * 0.2, canvas.width * 0.8],
                    duration: 1.5,
                    ease: "inOutQuad",
                },
            );
            narration.dialogue = {
                text: "Mode 'pixi': one PixiJS ticker drives the engine. The first triangle moves left to right. Continue for the 'animejs' mode.",
            };
        },
        () => {
            setAnimejsDriver({ mode: "animejs" });
            animejs.animate(
                a,
                {
                    x: [canvas.width * 0.8, canvas.width * 0.2],
                    duration: 1.5,
                    ease: "inOutQuad",
                },
            );
            narration.dialogue = {
                text: "Mode 'animejs': Anime.js's own loop drives the engine (it stops by itself when idle). The first triangle moves right to left. Continue for the 'pixi-auto' mode.",
            };
        },
        () => {
            setAnimejsDriver({ mode: "pixi-auto" });
            animejs.animate(
                a,
                {
                    x: [canvas.width * 0.2, canvas.width * 0.8],
                    duration: 1.5,
                    ease: "inOutQuad",
                },
            );
            const driver = getAnimejsDriver();
            narration.dialogue = {
                text: `Mode 'pixi-auto': the PixiJS ticker runs only while an animation does. Running animations right now: ${driver.running}, ticker started: ${driver.ticker?.started}. Continue to run a raw animation.`,
            };
        },
        () => {
            const sprite = canvas.find(b);
            if (sprite) {
                animate(sprite, { rotation: Math.PI * 2, duration: 1.5, ease: "linear" });
            }
            narration.dialogue = {
                text: "A raw animate() (not saved by Pixi'VN) rotates the second triangle through the same driver. Close this label to go back to the menu; the driver is left in 'pixi-auto' mode.",
            };
        },
    ],
    CATEGORY,
);
