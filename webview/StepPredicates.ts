import { element, textButton, textSpan } from "./Elements";
import { FoldedParts } from "./FoldedParts";
import { isModern } from "./Look";
import { TlaTraceValues } from "./TlaTraceValues";
import { TlaValue, shortTextOf, splitOutsideBrackets } from "./TlaValue";
import { TlaValueTree } from "./TlaValueTree";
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

function predicateTooltip({ text, atoms }: PredicateCall, isTla?: boolean): string {
    if (isTla)
        return text + "\nThis action of the model makes the step." + (atoms ? " The values are its arguments." : "");
    return text + "\nThis predicate of the model is true for this step." +
        (atoms ? " The atoms are its arguments." : "");
}

function argumentsOf({ atoms }: PredicateCall, isTla?: boolean): string {
    return isTla ? "(" + atoms + ")" : "[" + atoms + "]";
}

// The arguments of a TLA+ action with their nested parts, when one of them has parts.
function nestedArguments({ name, atoms }: PredicateCall, trace: Trace, folded: FoldedParts): HTMLElement[] {
    const values = splitOutsideBrackets(atoms, ", ");
    return values.every(value => new TlaValue(value).isSimple) ? [] : [element("div", "atoms", ...new TlaValueTree(name, folded, TlaTraceValues.of(trace)).ofValues(values))];
}

function predicateSpan(call: PredicateCall, trace: Trace, folded: FoldedParts): HTMLElement {
    const { isTla } = trace, { text, name, atoms } = call, predicate = textSpan(isModern() ? "" : text, "predicate");
    predicate.title = predicateTooltip(call, isTla);
    if (!isModern())
        return predicate;
    const nested = isTla ? nestedArguments(call, trace, folded) : [], short = argumentsOf(call, isTla);
    predicate.append(textSpan(name, "action"), ...(nested.length > 0 || !atoms ? nested : [short]));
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

/** The names of a step on one line, or what the page tells of a step without a name. */
export function stepNameText(trace: Trace, before: number): string {
    const calls = namedPredicates(trace, before).names.map(callOf);
    const names = calls.map(call => call.atoms ? call.name + argumentsOf(call, trace.isTla) : call.name);
    return [...names, ...noteOfStep(trace, before, names).map(note => note.textContent)].join(", ");
}

// The names of a step, each with its arguments and the text of the model below it.
export function stepNames(trace: Trace, before: number, folded: FoldedParts | undefined): HTMLElement[] {
    const { names } = namedPredicates(trace, before);
    const shownTexts = new Set<string>();
    return [...names.flatMap(predicate => {
        const texts = stepTexts(trace, before, [predicate]).filter(text => !shownTexts.has(text));
        texts.forEach(text => shownTexts.add(text));
        return [stepName(callOf(predicate), trace, folded), ...textRows(texts)];
    }), ...noteOfStep(trace, before, names)];
}

function stepName(call: PredicateCall, trace: Trace, folded: FoldedParts | undefined): HTMLElement {
    const { isTla } = trace, { name, atoms } = call, div = document.createElement("div"), nested = isTla && folded ? nestedArguments(call, trace, folded) : [];
    div.className = "stepName";
    div.title = predicateTooltip(call, isTla) + "\nDouble-click to go to it in the model.";
    div.append(textSpan(name, "action"), ...(nested.length > 0 || !atoms ? nested : [textSpan(isTla ? shortTextOf(atoms) : atoms, "atoms")]));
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
    /** Called when the user opens or closes the folded predicates, or parts of an argument. */
    onFold: () => void = () => {};
    private showsUsual = false;
    private readonly foldedParts = new FoldedParts(() => this.onFold());

    of(trace: Trace, before: number): HTMLElement[] {
        if (before < 0)
            return [];
        const spanOf = (text: string) => predicateSpan(callOf(text), trace, this.foldedParts);
        if (!isModern())
            return trace.predicates[before].map(spanOf);
        const { names, folded } = namedPredicates(trace, before);
        return [...(this.showsUsual ? [...names, ...folded] : names).map(spanOf), ...textRows(stepTexts(trace, before, names)),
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
