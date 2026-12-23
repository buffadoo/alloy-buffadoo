import { textSpan } from "./Elements";
import { valueCell } from "./ValueCell";
import type { StateVariable } from "./View";

/** The parts of the page that the user opened or closed, by path. */
export type OpenedParts = Map<string, boolean>;

export function treeRow(depth: number, text: string): HTMLDivElement {
    const row = document.createElement("div");
    row.className = "row";
    row.style.paddingLeft = depth * 14 + 28 + "px";
    row.append(textSpan("", "toggle"), text);
    return row;
}

export function variableRow(variable: StateVariable, depth: number, text: string): HTMLDivElement {
    const row = treeRow(depth, text);
    row.append(" ", valueCell(variable));
    return row;
}

/** The variables of a state as rows that open and close. */
export class VariableTree {
    constructor(private readonly openedParts: OpenedParts) {}

    // The sigs, in each sig its atoms, and in each atom its fields.
    rowsOf(variables: StateVariable[], path: string, depth: number, isOpen: boolean): HTMLElement[] {
        const sigs = variables.filter(v => v.isSig).map(v => variableRow(v, depth, v.name));
        const fieldRows = (fields: StateVariable[], fieldDepth: number) => () => fields.map(v => variableRow(v, fieldDepth, v.field));
        const trees = [...Map.groupBy(variables.filter(v => !v.isSig), v => v.sig)].map(([sig, fields]) => {
            const atoms = Map.groupBy(fields, v => v.atom), sigPath = path + "/" + sig;
            // An atom with the name of its sig is the only one.
            if (atoms.has(sig))
                return this.foldedRows(sigPath, depth, sig, fields.length, isOpen, fieldRows(fields, depth + 1));
            return this.foldedRows(sigPath, depth, sig, atoms.size, isOpen, () => [...atoms].map(([atom, ofAtom]) =>
                this.foldedRows(sigPath + "/" + atom, depth + 1, atom, ofAtom.length, isOpen, fieldRows(ofAtom, depth + 2))));
        });
        return [...sigs, ...trees];
    }

    // A row that opens and closes the rows made by addRows.
    foldedRows(path: string, depth: number, text: string, count: number, isOpenAtFirst: boolean,
               addRows: () => HTMLElement[]): HTMLElement {
        const part = document.createElement("div"), row = treeRow(depth, text), rows = document.createElement("div");
        row.append(textSpan(String(count), "count"));
        const isOpen = () => this.openedParts.get(path) ?? isOpenAtFirst;
        const update = () => {
            row.firstChild!.textContent = isOpen() ? "\u25be" : "\u25b8";
            rows.replaceChildren(...(isOpen() ? addRows() : []));
        };
        row.addEventListener("click", ev => {
            ev.stopPropagation();
            this.openedParts.set(path, !isOpen());
            update();
        });
        update();
        part.append(row, rows);
        return part;
    }
}
