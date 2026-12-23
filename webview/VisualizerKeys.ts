import { targetOf } from "./Elements";
import type { RunResults } from "./RunResults";
import type { ShownInstance } from "./ShownInstance";
import { lastStateOf } from "./TraceSteps";
import type { Trace } from "./View";

function isInput(target: Element): boolean {
    return ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName) || (target as HTMLElement).isContentEditable;
}

function hasModifier(event: KeyboardEvent): boolean {
    return [event.altKey, event.ctrlKey, event.metaKey, event.shiftKey].includes(true);
}

/**
 * The keys of the visualizer. Up and Down walk through the instances of the
 * results. Left and Right walk through the steps, and Home and End go to the
 * first and the last one.
 */
export class VisualizerKeys {
    private static readonly neighbours = new Map([["ArrowUp", -1], ["ArrowDown", 1]]);

    constructor(private readonly instance: ShownInstance, private readonly results: RunResults) {
        window.addEventListener("keydown", ev => {
            if (!isInput(targetOf(ev)) && !hasModifier(ev))
                this.press(ev);
        });
    }

    private press(event: KeyboardEvent): void {
        const { trace } = this.instance, distance = VisualizerKeys.neighbours.get(event.key);
        const step = trace ? this.stepFor(event.key, trace) : undefined;
        if (distance === undefined && step === undefined)
            return;
        event.preventDefault();
        if (distance !== undefined)
            this.results.openNeighbour(distance);
        else if (step !== trace!.before)
            this.instance.showStep(step!);
    }

    // The step to which a key goes, or undefined for a key that goes to none.
    private stepFor(key: string, trace: Trace): number | undefined {
        const { before } = trace, last = lastStateOf(trace);
        const wanted = new Map([["ArrowLeft", before - 1], ["ArrowRight", before + 1], ["Home", 0], ["End", last]]).get(key);
        return wanted === undefined ? undefined : Math.max(0, Math.min(last, wanted));
    }
}
