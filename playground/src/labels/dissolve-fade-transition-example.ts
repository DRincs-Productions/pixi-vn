import { Assets, canvas, transitions } from "@drincs/pixi-vn/canvas";
import { narration } from "@drincs/pixi-vn/narration";
import { registerTestLabel } from "./registry";

const imageA = "dissolve-fade-example-a";
const imageB = "dissolve-fade-example-b";

function imageData(color: string) {
    return `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"><rect width="320" height="240" fill="${color}"/></svg>`)}`;
}

function addImageAsset(alias: string, color: string) {
    if (!Assets.resolver.hasKey(alias)) {
        Assets.add({ alias, src: imageData(color) });
    }
}

registerTestLabel(
    "dissolve-fade-transition-example",
    "Canvas: dissolve/fade transition",
    [
        async () => {
            addImageAsset(imageA, "#ef8354");
            addImageAsset(imageB, "#2f6690");
            await Assets.load([imageA, imageB]);
            canvas.clear();
            narration.dialogue = {
                text: "Assets preloaded and canvas cleared. Click Continue to show the orange image with showWithDissolve.",
            };
        },
        async () => {
            await transitions.showWithDissolve(
                { alias: "dissolve-image", component: { value: imageA, options: { xAlign: 0.5, yAlign: 0.5, anchor: 0.5 } } },
                { duration: 1 },
            );
            narration.dialogue = {
                text: "showWithDissolve: the orange image should fade in from transparent. Continue to replace it with showWithFade.",
            };
        },
        async () => {
            await transitions.showWithFade({ alias: "dissolve-image", component: imageB }, { duration: 1 });
            narration.dialogue = {
                text: "showWithFade (replace): the orange image fades out, then the blue image fades in. Continue to remove it.",
            };
        },
        async () => {
            transitions.removeWithFade("dissolve-image", { duration: 1 });
            narration.dialogue = {
                text: "removeWithFade: the blue image should fade out and be removed.",
            };
        },
    ],
    "Canvas transitions",
);
