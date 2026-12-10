import {
    animate,
    animejs,
    fromAnimeAnimation,
    fromAnimeSequence,
    getAnimejsDriver,
    setAnimejsDriver,
    timeline,
} from "@drincs/pixi-vn/animejs";
import {
    animate as nativeAnimate,
    createTimeline,
    type AnimationParams,
    type TargetsParam,
    type TimelinePosition,
} from "animejs";
import type { AnimeSequenceStep } from "@drincs/pixi-vn/animejs";
import { Assets, canvas, showImage } from "@drincs/pixi-vn/canvas";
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

// Keep the literal at the call so AnimatorKit can save its edits here.
function editorAnimation<T>(target: TargetsParam, animate: (target: TargetsParam, params: AnimationParams) => T) {
    return animate(target, {
        id: "Playground triangle lift",
        y: 180,
        duration: 1.2,
        ease: "linear",
        autoplay: false,
    });
}

function editorSequence<T>(
    first: T,
    second: T,
    tl: {
        add(target: T, parameters: AnimationParams, position?: TimelinePosition): unknown;
        label(label: string, position: TimelinePosition): unknown;
    },
) {
    tl.add(first, { id: "Slide orange triangle", x: 360, duration: 0.6, ease: "linear" });
    tl.label("spin", 0.6);
    tl.add(first, { id: "Turn orange triangle", angle: 90, duration: 0.4 }, "spin");
    tl.add(second, { id: "Turn green triangle", angle: -90, duration: 0.7 }, "spin+=0.1");
}

registerTestLabel(
    "animejs-editor-conversion",
    "Animejs: AnimatorKit preview and conversion",
    [
        async () => {
            await showTargets();
            const preview = editorAnimation(canvas.find(a)!, nativeAnimate);
            preview.play();
            narration.dialogue = {
                text: "The orange triangle previews the native Anime.js animation. Continue to replay the same source through canvas.animate.",
            };
        },
        async () => {
            await showTargets();
            const { keyframes, options } = editorAnimation(canvas.find(a)!, (_, parameters) =>
                fromAnimeAnimation(parameters),
            );
            canvas.animate(a, { ...keyframes, ...options, autoplay: true });
            narration.dialogue = {
                text: `The orange triangle moves to y=${keyframes.y} in ${options.duration} s through canvas.animate. Continue to preview the native timeline.`,
            };
        },
        async () => {
            await showTargets();
            const tl = createTimeline({ id: "Playground triangle sequence", autoplay: false });
            editorSequence(canvas.find(a)!, canvas.find(b)!, tl);
            tl.play();
            narration.dialogue = {
                text: "The native timeline moves the orange triangle and turns both triangles. Continue to replay the same source through animejs.sequence.",
            };
        },
        async () => {
            await showTargets();
            const nativeSteps: AnimeSequenceStep[] = [];
            editorSequence(a, b, {
                add: (target, parameters, position) => nativeSteps.push({ target, parameters, position }),
                label: (label, position) => nativeSteps.push({ label, position }),
            });
            const { steps, options } = fromAnimeSequence(nativeSteps);
            animejs.sequence(steps, options);
            const last = steps[steps.length - 1];
            narration.dialogue = {
                text: `The orange triangle moves right, then both triangles turn. The green triangle starts at ${last.position} and turns for ${"options" in last ? last.options?.duration : undefined} s.`,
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

registerTestLabel(
    "animejs-canvas-animate-example",
    "Animejs: canvas.animate (keyframes and sequence forms)",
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
                text: "Both triangles should rise and fade to 0.4 together. Continue to run the sequence form on the first triangle.",
            };
        },
        () => {
            canvas.animate(a, [
                [{ x: canvas.width * 0.5 }, { duration: 0.6, ease: "inOutQuad" }],
                [{ angle: 180 }, { duration: 0.6, ease: "linear", position: "<<" }],
                [{ alpha: 1, scaleX: 1.5 }, { duration: 0.4 }],
                [{ y: canvas.height * 0.5 }],
            ]);
            narration.dialogue = {
                text: "Expected: the first triangle moves to the center while rotating 180° (same 0.6 s), then gets opaque and wider (0.4 s), then moves down to the middle (default 1 s). Close this label to go back to the menu.",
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
