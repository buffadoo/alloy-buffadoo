// The lines of the tables with the changes of a step and with the lasting values.
import { textSpan } from "./Elements";
import type { TlaValue } from "./TlaValue";
import { type PartChange, partsChangedByStep } from "./TlaValueChanges";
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

/** The parts of the variable of a TLA+ model that the step changes, each in a line. */
export function linesOfParts(variable: StateVariable): HTMLTableRowElement[] {
    return partsChangedByStep(variable).map(part => lineOfPart(variable.field, part));
}

function lineOfPart(field: string, { path, before, after, hasElements }: PartChange): HTMLTableRowElement {
    const spans = (values: TlaValue[], sign: string) => values.map(({ shortText, text }) => {
        const span = textSpan((hasElements ? sign + " " : "") + shortText, "");
        span.title = text;
        return span;
    });
    const isWhole = path.length === 0 && !hasElements && [...before, ...after].every(value => value.isSimple);
    return changeLine(isWhole ? "field" : "field inside", field + path.join(""), spans(before, "\u2212"), spans(after, "+"));
}

/** Notes at each line of which atom it tells. */
export function linesOfAtom(atom: string, lines: HTMLTableRowElement[]): HTMLTableRowElement[] {
    for (const line of lines)
        line.dataset.atom = atom;
    return lines;
}
