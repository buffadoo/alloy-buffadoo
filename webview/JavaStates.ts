import { textSpan } from "./Elements";
import type { ShownInstance } from "./ShownInstance";
import { type StepChanges, smallTrace } from "./StepChanges";
import type { StepPredicates } from "./StepPredicates";
import { endText, isChanged, isStepWithoutChange, lastStateOf, valuesOf } from "./TraceSteps";
import { type VariableTree, treeRow, variableRow } from "./VariableTree";
import type { StateVariable, Trace } from "./View";

/**
 * The trace in the look of Java's Alloy: the variables of each state, as TLA+
 * prints a trace, with what changed since the state before.
 */
export class JavaStates {
    constructor(private readonly instance: ShownInstance, private readonly tree: VariableTree,
                private readonly stepChanges: StepChanges, private readonly predicates: StepPredicates) {}

    of(trace: Trace): HTMLElement[] {
        return [...trace.states.map((_, state) => this.stateDiv(trace, state)), this.loopDiv(trace)];
    }

    private stateDiv(trace: Trace, state: number): HTMLElement {
        const div = document.createElement("div"), title = textSpan("State " + state, "title");
        div.className = "state";
        title.style.display = "block";
        if (!isStepWithoutChange(trace))
            for (const part of ["before", "after"] as const)
                if (trace[part] === state)
                    title.append(textSpan(part, "part"));
        div.classList.toggle("shown", [trace.before, trace.after].includes(state));
        div.append(...this.predicateRow(trace, state - 1), title, ...this.rowsOf(trace, state));
        div.addEventListener("click", () => this.instance.showStep(Math.max(0, state - 1)));
        return div;
    }

    // The state to which the trace goes back after the last one.
    private loopDiv(trace: Trace): HTMLElement {
        const last = lastStateOf(trace), div = document.createElement("div");
        div.className = "state";
        div.classList.toggle("shown", trace.before === last);
        div.append(...this.predicateRow(trace, last),
            textSpan("\u21ba " + (trace.hasEnd ? endText(trace) : last === 0 ? "Nothing changes in this trace" : "Back to state " + trace.loop), "title"));
        div.addEventListener("click", () => this.instance.showStep(last));
        return div;
    }

    // The predicates of the step to a state, above the state.
    private predicateRow(trace: Trace, before: number): HTMLElement[] {
        const predicates = this.predicates.of(trace, before);
        if (predicates.length === 0)
            return [];
        const row = document.createElement("div");
        row.className = "predicates";
        row.append(...predicates);
        return [row];
    }

    private rowsOf(trace: Trace, state: number): HTMLElement[] {
        return state === 0 ? this.valueRows(trace, state, "Values", () => true) :
            [...this.changeRows(trace, state), ...this.valueRows(trace, state, "Unchanged", v => !isChanged(v))];
    }

    // What the step to a state changes, by atom, and below it the other
    // changes, closed.
    private changeRows(trace: Trace, state: number): HTMLElement[] {
        const { open, others, path } = this.stepChanges.partsOf(trace, state);
        const rows: HTMLElement[] = open.filter(v => v.isSig).map(v => variableRow(v, 0, v.name));
        for (const [atom, fields] of Map.groupBy(open.filter(v => !v.isSig), v => v.atom))
            rows.push(treeRow(0, atom), ...fields.map(v => variableRow(v, 1, v.field)));
        if (others.length > 0)
            rows.push(this.tree.foldedRows({ path, depth: 0, text: "Other changes", count: others.length, isOpenAtFirst: false,
                makeRows: () => this.tree.rowsOf(others, path, 1, false) }));
        return rows;
    }

    // The values of a state without what the step to it changes, closed.
    private valueRows(trace: Trace, state: number, text: string, isShown: (variable: StateVariable) => boolean): HTMLElement[] {
        const variables = trace.states[state], values = valuesOf(trace, state).filter((_, i) => isShown(variables[i]));
        const isSmall = variables.length <= smallTrace, path = "state" + state;
        return values.length === 0 ? [] : [this.tree.foldedRows({ path, depth: 0, text, count: values.length, isOpenAtFirst: isSmall && state === 0,
            makeRows: () => this.tree.rowsOf(values, path, 1, isSmall) })];
    }
}
