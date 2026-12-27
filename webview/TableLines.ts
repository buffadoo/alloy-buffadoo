// The lines of the tables with the changes of a step and with the lasting values.
import { element, textSpan } from "./Elements";
import type { FoldedParts } from "./FoldedParts";
import { TlaStepValues } from "./TlaStepValues";
import type { TlaTraceValues } from "./TlaTraceValues";
import { changeByStep } from "./TlaValueChanges";
import { TlaValueTree } from "./TlaValueTree";
import type { StateVariable } from "./View";

export function lineOfName(text: string, kind: string): HTMLTableRowElement {
    const line = document.createElement("tr"), cell = document.createElement("td");
    line.className = "atom " + kind;
    cell.colSpan = 3;
    cell.append(text, ...(["new", "gone"].includes(kind) ? [textSpan(kind, "mark")] : []));
    line.append(cell);
    return line;
}

/** A line that opens and closes the lines below it. */
export function foldLine(isOpen: boolean, text: string, onClick: () => void): HTMLTableRowElement {
    const line = lineOfName((isOpen ? "\u25be " : "\u25b8 ") + text, "others");
    line.addEventListener("click", ev => {
        ev.stopPropagation();
        onClick();
    });
    return line;
}

export function changeLine(kind: string, name: string, before: (Node | string)[], after: (Node | string)[]): HTMLTableRowElement {
    const line = document.createElement("tr");
    line.className = kind;
    const parts: [(Node | string)[], string][] = [[[name], "name"], [before, "before"], [after, "after"]];
    for (const [texts, part] of parts) {
        const cell = document.createElement("td");
        cell.className = part;
        for (const text of texts) {
            const div = document.createElement("div");
            div.append(text);
            cell.append(div);
        }
        line.append(cell);
    }
    return line;
}

// The old and the new value of a field or, when it has more values, those
// that it lost and got.
export function fieldLine({ field, values, added, removed }: StateVariable): HTMLTableRowElement {
    const valueOrNone = (list: string[]) => list.length > 0 ? list : ["none"];
    if (values.length <= 1 && removed.length <= 1)
        return changeLine("field", field, valueOrNone(removed), valueOrNone(values));
    return changeLine("field", field, removed.map(value => "\u2212 " + value), added.map(value => "+ " + value));
}

/** What the step changes of the variable of a TLA+ model: its value, or the nested parts of its value. */
export function lineOfTlaVariable(variable: StateVariable, folded: FoldedParts, traceValues: TlaTraceValues): HTMLTableRowElement {
    const { name, field } = variable, { changes } = changeByStep(variable, traceValues);
    if (changes.every(({ path, before, after, hasElements }) => path.length === 0 && !hasElements && [...before, ...after].every(value => value.isSimple)))
        return fieldLine(variable);
    const line = changeLine("field inside", field, [], []), cell = element("td", "nested", ...new TlaValueTree(name, folded, new TlaStepValues(traceValues)).ofChanges(changes));
    line.replaceChildren(line.cells[0], cell);
    return line;
}

/** Notes at each line of which atom it tells. */
export function linesOfAtom(atom: string, lines: HTMLTableRowElement[]): HTMLTableRowElement[] {
    for (const line of lines)
        line.dataset.atom = atom;
    return lines;
}
