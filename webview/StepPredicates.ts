import { element, textButton, textSpan } from "./Elements";
import { isModern } from "./Look";
import { shortTextOf } from "./TlaValue";
import { endText, isStill, lastStateOf, namedPredicates, stepTexts } from "./TraceSteps";
import type { Trace } from "./View";

/** A predicate with the atoms that are its arguments, as in "switch[Lamp0]". */
interface PredicateCall {
    text: string;
    name: string;
    atoms: string;
}

function callOf(text: string): PredicateCall {
    const at = text.indexOf("[");
    return at < 0 ? { text, name: text, atoms: "" } : { text, name: text.slice(0, at), atoms: text.slice(at + 1, -1) };
}

/** The arguments, those of a TLA+ action without the parts that are inside other parts. */
function shownAtoms({ atoms }: PredicateCall, isTla?: boolean): string {
    return isTla ? shortTextOf(atoms) : atoms;
}

function predicateTooltip({ text, atoms }: PredicateCall, isTla?: boolean): string {
    if (isTla)
        return text + "\nThis action of the model makes the step." + (atoms ? " The values are its arguments." : "");
    return text + "\nThis predicate of the model is true for this step." +
        (atoms ? " The atoms are its arguments." : "");
}

function predicateSpan(call: PredicateCall, isTla?: boolean): HTMLElement {
    const { text, name, atoms } = call, predicate = textSpan(isModern() ? "" : text, "predicate");
    predicate.title = predicateTooltip(call, isTla);
    if (isModern())
        predicate.append(textSpan(name, "action"), atoms ? (isTla ? "(" + shortTextOf(atoms) + ")" : "[" + atoms + "]") : "");
    return predicate;
}

function noteOfStep(trace: Trace, before: number, names: string[]): HTMLElement[] {
    if (isStill(trace, before))
        return [before === lastStateOf(trace) ? endSpan(trace) : stillSpan()];
    return names.length === 0 ? [textSpan(trace.isTla ? "No action describes this step" : "No predicate describes this step", "unnamed")] : [];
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
    const span = textSpan(trace.order || trace.hasEnd ? endText(trace) : "Nothing changes after this", "unnamed");
    span.title = trace.hasEnd ? "The trace has no more steps" : trace.order ? "The order of the model ends here" : "The trace stays in the last state";
    return span;
}

// The names of a step, each with its arguments and the text of the model below it.
export function stepNames(trace: Trace, before: number): HTMLElement[] {
    const { names } = namedPredicates(trace, before);
    const shownTexts = new Set<string>();
    return [...names.flatMap(predicate => {
        const texts = stepTexts(trace, before, [predicate]).filter(text => !shownTexts.has(text));
        texts.forEach(text => shownTexts.add(text));
        return [stepName(callOf(predicate), trace.isTla), ...textRows(texts)];
    }), ...noteOfStep(trace, before, names)];
}

function stepName(call: PredicateCall, isTla?: boolean): HTMLElement {
    const { name, atoms } = call, div = document.createElement("div");
    div.className = "stepName";
    div.title = predicateTooltip(call, isTla) + "\nDouble-click to go to it in the model.";
    div.append(textSpan(name, "action"), ...(atoms ? [textSpan(shownAtoms(call, isTla), "atoms")] : []));
    return div;
}

function textRows(texts: string[]): HTMLElement[] {
    return texts.map(text => element("div", "stepText", text));
}

/**
 * The predicates of the model that are true for a step, as TLA+ names the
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
            return trace.predicates[before].map(callOf).map(call => predicateSpan(call, trace.isTla));
        const { names, folded } = namedPredicates(trace, before);
        return [...(this.showsUsual ? [...names, ...folded] : names).map(callOf).map(call => predicateSpan(call, trace.isTla)), ...textRows(stepTexts(trace, before, names)),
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
