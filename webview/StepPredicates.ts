import { element, textButton, textSpan } from "./Elements";
import { isModern } from "./Look";
import { endText, isStill, lastStateOf, namedPredicates, textOfStep } from "./TraceSteps";
import type { Trace } from "./View";

function partsOfPredicate(text: string): { name: string, atoms: string } {
    const at = text.indexOf("[");
    return at < 0 ? { name: text, atoms: "" } : { name: text.slice(0, at), atoms: text.slice(at + 1, -1) };
}

function predicateTooltip(text: string): string {
    return text + "\nThis predicate of the model is true for this step." +
        (text.includes("[") ? " The atoms are its arguments." : "");
}

function predicateSpan(text: string): HTMLElement {
    const { name, atoms } = partsOfPredicate(text), predicate = textSpan(isModern() ? "" : text, "predicate");
    predicate.title = predicateTooltip(text);
    if (isModern())
        predicate.append(textSpan(name, "action"), atoms ? "[" + atoms + "]" : "");
    return predicate;
}

function noteOfStep(trace: Trace, before: number, names: string[]): HTMLElement[] {
    if (isStill(trace, before))
        return [before === lastStateOf(trace) ? endSpan(trace) : stillSpan()];
    return names.length === 0 && textOfStep(trace, before).length === 0 ? [textSpan("No predicate describes this step", "unnamed")] : [];
}

// An Alloy trace never ends, so nothing changes after the last state. A
// step before it without a change cannot be observed, which is marked.
function stillSpan(): HTMLElement {
    const span = textSpan("This step changes nothing", "unobservable");
    span.title = "The states before and after this step are the same";
    return span;
}

// The atoms of an ordered sig end with the last one.
function endSpan(trace: Trace): HTMLElement {
    const span = textSpan(trace.order ? endText(trace) : "Nothing changes after this", "unnamed");
    span.title = trace.order ? "The order of the model ends here" : "The trace stays in the last state";
    return span;
}

// The names of a step, each with its arguments below it.
export function stepNames(trace: Trace, before: number): HTMLElement[] {
    const { names } = namedPredicates(trace, before);
    return [...names.map(text => {
        const { name, atoms } = partsOfPredicate(text), div = document.createElement("div");
        div.className = "stepName";
        div.title = predicateTooltip(text) + "\nDouble-click to go to it in the model.";
        div.append(textSpan(name, "action"), ...(atoms ? [textSpan(atoms, "atoms")] : []));
        return div;
    }), ...textOfStep(trace, before).map(text => element("div", "stepText", text)), ...noteOfStep(trace, before, names)];
}

/**
 * The predicates of the model that hold for a step, as TLA+ names the
 * action of each step. In the modern look those that tell least about the step
 * are folded, and a step without a name says so.
 */
export class StepPredicates {
    /** Called when the user opens or closes the folded predicates. */
    onFold: () => void = () => {};
    private showsUsual = false;

    of(trace: Trace, before: number): HTMLElement[] {
        if (before < 0)
            return [];
        if (!isModern())
            return trace.predicates[before].map(predicateSpan);
        const { names, folded } = namedPredicates(trace, before);
        return [...(this.showsUsual ? [...names, ...folded] : names).map(predicateSpan), ...textOfStep(trace, before).map(text => element("div", "stepText", text)),
            ...noteOfStep(trace, before, names), ...(folded.length > 0 ? [this.foldButton(folded.length)] : [])];
    }

    private foldButton(count: number): HTMLButtonElement {
        return textButton(this.showsUsual ? "Hide the others" : count + (count === 1 ? " other is also true" : " others are also true"),
            "Other predicates of the model that are true for this step, which the command does not ask for or which tell less about it", (_, ev) => {
                ev.stopPropagation();
                this.showsUsual = !this.showsUsual;
                this.onFold();
            }, "fold");
    }
}
