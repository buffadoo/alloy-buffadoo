// The steps of a trace. The step from a state goes to the state after it, and
// the step from the last state goes back to the state at which the trace loops.
import type { StateVariable, Trace } from "./View";

export function isChanged(variable: StateVariable): boolean {
    return variable.added.length + variable.removed.length > 0;
}

export function lastStateOf(trace: Trace): number {
    return trace.states.length - 1;
}

// The state after the step from a state.
export function stateAfter(trace: Trace, state: number): number {
    return state === lastStateOf(trace) ? trace.loop : state + 1;
}

// The variables of a state without what the step to it changes.
export function valuesOf(trace: Trace, state: number): StateVariable[] {
    return trace.states[state].map(v => ({ ...v, added: [], removed: [] }));
}

// Whether the states before and after the shown step are the same.
export function isStepWithoutChange({ before, after, states }: Trace): boolean {
    return before === after || (after === before + 1 && !states[after].some(isChanged));
}

// Whether the state after the step from the state is the same as the state.
export function isStill(trace: Trace, before: number): boolean {
    const last = lastStateOf(trace);
    return before === last ? trace.loop === last : before >= 0 && !trace.states[before + 1].some(isChanged);
}

// Whether the trace stays in the state for ever.
export function isEndOfTrace(trace: Trace, state: number): boolean {
    return state === lastStateOf(trace) && isStill(trace, state);
}

// The number of steps, without the one that stays in the last state.
export function stepCount(trace: Trace): number {
    const count = trace.states.length;
    return isEndOfTrace(trace, count - 1) ? count - 1 : count;
}

// The texts that the comments of the model give the predicates at the step,
// each once.
export function stepTexts(trace: Trace, before: number, predicates: string[]): string[] {
    const texts = trace.stepTexts?.[before] ?? [];
    return [...new Set(predicates.map(predicate => texts[trace.predicates[before].indexOf(predicate)]))].filter(text => text);
}

export function stepTitle(trace: Trace): string {
    return isEndOfTrace(trace, trace.before) ? "End:" : "Step " + (trace.before + 1) + ":";
}

export function endText(trace: Trace): string {
    if (trace.hasEnd)
        return "The trace ends here";
    const last = lastStateOf(trace);
    if (!isEndOfTrace(trace, last))
        return "The trace repeats from step " + (trace.loop + 1);
    if (trace.order)
        return "This is the last " + trace.order;
    return last === 0 ? "Nothing changes in this trace" : "Nothing changes after this";
}

// The predicates that name the step from the state, and the others.
export function namedPredicates(trace: Trace, before: number): { names: string[], folded: string[] } {
    const texts = trace.predicates[before], usual = trace.usualPredicates ? trace.usualPredicates[before] : [];
    const isUnnamed = usual.length === 0 && isStill(trace, before), folded = isUnnamed ? texts : usual;
    return { names: texts.filter(text => !folded.includes(text)), folded };
}

export interface StateTitle {
    text: string;
    tooltip: string;
    state: number;
}

// The titles of the states of the step in the modern look: one when
// nothing changes. The tooltip has the number that Alloy gives the state.
export function stateTitles(trace: Trace): StateTitle[] {
    const { before, after, order } = trace;
    const titleOf = (text: string, state: number) => ({ text, tooltip: order ? order + " " + state : "State " + state + " of Alloy", state });
    if (isEndOfTrace(trace, before))
        return [titleOf("At the end", before)];
    return isStepWithoutChange(trace) ? [titleOf("Before and after", before)] : [titleOf("Before", before), titleOf("After", after)];
}
