import { splitAnimationParameters } from "../../src/animejs/interfaces/AnimationOptions";

/**
 * Reads a spied `canvas.animate(target, parameters, priority)` call: the parameters split into the properties to
 * animate and the options, like `canvas.animate` does.
 */
export function animateCall(call: readonly unknown[]): {
    target: any;
    keyframes: any;
    options: any;
    priority: unknown;
} {
    const [target, parameters, priority] = call;
    const { keyframes, options } = splitAnimationParameters(parameters as Record<string, unknown>);
    return { target, keyframes, options, priority };
}
