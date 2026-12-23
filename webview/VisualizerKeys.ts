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

/** The step to which a key goes, or undefined for a key that goes to none. */
function stepFor(key: string, trace: Trace): number | undefined {
    const { before } = trace, last = lastStateOf(trace);
    const wanted = new Map([["ArrowUp", before - 1], ["ArrowDown", before + 1], ["Home", 0], ["End", last]]).get(key);
    return wanted === undefined ? undefined : Math.max(0, Math.min(last, wanted));
}

/**
 * The keys of the visualizer. Left and Right choose the column of the results
 * or that of the steps, as a click in the column does. Up and Down walk through
 * the chosen column, and Home and End go to the first and the last step. The
 * page marks the column while it has the focus.
 */
export class VisualizerKeys {
    private static readonly neighbours = new Map([["ArrowUp", -1], ["ArrowDown", 1]]);
    private choosesSteps = false;

    constructor(private readonly instance: ShownInstance, private readonly results: RunResults) {
        const markFocus = () => document.body.classList.toggle("focused", document.hasFocus());
        window.addEventListener("focus", markFocus);
        window.addEventListener("blur", markFocus);
        markFocus();
        window.addEventListener("pointerdown", ev => this.choose(targetOf(ev).closest("#results") === null), true);
        window.addEventListener("keydown", ev => {
            if (!isInput(targetOf(ev)) && !hasModifier(ev) && this.press(ev.key))
                ev.preventDefault();
        });
    }

    /** Marks the column again after another instance is shown, which can have no steps. */
    update(): void {
        document.body.classList.toggle("keysInSteps", this.stepsTrace !== null);
    }

    /** The trace whose steps the keys walk through, or null when they walk through the results. */
    private get stepsTrace(): Trace | null {
        return this.choosesSteps ? this.instance.trace : null;
    }

    private choose(steps: boolean): void {
        this.choosesSteps = steps;
        this.update();
    }

    /** Returns whether the key does something. */
    private press(key: string): boolean {
        if (key === "ArrowLeft" || key === "ArrowRight") {
            this.choose(key === "ArrowRight" && this.instance.trace !== null);
            return true;
        }
        return this.stepsTrace ? this.goToStep(key, this.stepsTrace) : this.goToCard(key);
    }

    private goToStep(key: string, trace: Trace): boolean {
        const step = stepFor(key, trace);
        if (step !== undefined && step !== trace.before)
            this.instance.showStep(step);
        return step !== undefined;
    }

    private goToCard(key: string): boolean {
        const distance = VisualizerKeys.neighbours.get(key);
        if (distance !== undefined)
            this.results.openNeighbour(distance);
        return distance !== undefined;
    }
}
