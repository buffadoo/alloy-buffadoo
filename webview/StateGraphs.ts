import { textButton } from "./Elements";
import type { GraphState } from "./Graph";
import { TlaStepValues } from "./TlaStepValues";
import { TlaTraceValues } from "./TlaTraceValues";
import { stateTitles, valuesOf } from "./TraceSteps";
import type { VariableTree } from "./VariableTree";
import type { Trace, View } from "./View";

/** The graphs of the states with their titles, as the cards show them. */
export class StateGraphs {
    // The places of the graphs of which the list of values is open. The lists
    // stay open when another step is shown.
    private readonly openedLists = new Set<number>();

    constructor(private readonly tree: VariableTree) {}

    // The graphs of the states, and only one when nothing changes in the step.
    of({ panes, variables: trace }: View): GraphState[] {
        if (!trace || panes.length !== 2)
            return panes;
        const tlaStep = trace.isTla ? new TlaStepValues(TlaTraceValues.of(trace), trace.before, trace.after) : undefined;
        return stateTitles(trace).map(({ text, tooltip, state }, i) =>
            ({ ...panes[i], title: text, tooltip, tlaStep, details: this.allValues(trace, state, i) }));
    }

    // The button that shows all values of a state in a list over its graph.
    private allValues(trace: Trace, state: number, place: number): HTMLElement {
        const div = document.createElement("div"), list = document.createElement("div"), values = valuesOf(trace, state);
        div.className = "all-values";
        list.className = "list variables";
        const button = textButton("", "All values of this state", () => {
            if (!this.openedLists.delete(place))
                this.openedLists.add(place);
            update();
        }, "fold");
        const update = () => {
            const isOpen = this.openedLists.has(place);
            button.textContent = isOpen ? "Hide values" : (values.length === 1 ? "1 value" : "All " + values.length + " values");
            list.replaceChildren(...(isOpen ? this.tree.rowsOf(values, "all" + place, 0, false) : []));
            list.classList.toggle("on", isOpen);
        };
        update();
        div.append(button, list);
        return div;
    }
}
