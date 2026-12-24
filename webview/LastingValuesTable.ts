import { element, textButton } from "./Elements";
import type { GraphLinks } from "./GraphLinks";
import { type LastingValue, lastingValues } from "./LastingValues";
import type { ShownInstance } from "./ShownInstance";
import { changeLine, foldLine, lineOfName, linesOfAtom } from "./TableLines";
import { lastStateOf } from "./TraceSteps";
import type { OpenedParts } from "./VariableTree";
import type { Trace } from "./View";

/**
 * At the end of the trace, the values that a step set and that no later
 * step changed: those of fields that were empty at the start, and closed
 * the others. A click on the number of a step shows the step.
 */
export class LastingValuesTable {
    private static readonly path = "changedValues";

    constructor(private readonly instance: ShownInstance, private readonly links: GraphLinks,
                private readonly openedParts: OpenedParts, private readonly onFold: () => void) {}

    of(trace: Trace): HTMLElement[] {
        const values = trace.before === lastStateOf(trace) ? lastingValues(trace.states) : [];
        if (values.length === 0)
            return [];
        const table = document.createElement("table"), title = element("div", "stepText", "Set by a step and not changed after it");
        table.className = "changes lasting";
        this.fill(table, values);
        this.links.link(table);
        title.title = "Look here for a value that the model should have cleared";
        return [title, table];
    }

    private fill(table: HTMLTableElement, values: LastingValue[]): void {
        const set = values.filter(v => v.wasEmpty), changed = values.filter(v => !v.wasEmpty);
        const isOpen = this.openedParts.get(LastingValuesTable.path) ?? set.length === 0;
        const changedLine = foldLine(isOpen, "Had another value at the start (" + changed.length + ")", () => {
            this.openedParts.set(LastingValuesTable.path, !isOpen);
            this.fill(table, values);
            this.onFold();
        });
        table.replaceChildren(changeLine("header", "", ["Value"], ["Set in step"]), ...this.linesOf(set),
            ...(changed.length > 0 ? [changedLine] : []), ...(isOpen ? this.linesOf(changed) : []));
    }

    private linesOf(values: LastingValue[]): HTMLTableRowElement[] {
        return [...Map.groupBy(values, v => v.atom)].flatMap(([atom, ofAtom]) =>
            linesOfAtom(atom, [lineOfName(atom, "lasting"), ...ofAtom.map(({ field, value, before }) =>
                changeLine("field", field, [value], [this.stepButton(before)]))]));
    }

    private stepButton(before: number): HTMLButtonElement {
        return textButton(String(before + 1), "Show this step", (_, ev) => {
            ev.stopPropagation();
            this.instance.showStep(before);
        });
    }
}
