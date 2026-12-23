import { textSpan } from "./Elements";
import { valueCell } from "./ValueCell";
import type { StateVariable } from "./View";

/** The parts of the page that the user opened or closed, by path. */
export type OpenedParts = Map<string, boolean>;

/** A row that opens and closes the rows below it. */
interface FoldedPart {
    path: string;
    depth: number;
    text: string;
    count: number;
    isOpenAtFirst: boolean;
    makeRows: () => HTMLElement[];
}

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
            const atoms = Map.groupBy(fields, v => v.atom), part = { path: path + "/" + sig, depth, text: sig, isOpenAtFirst: isOpen };
            // An atom with the name of its sig is the only one.
            if (atoms.has(sig))
                return this.foldedRows({ ...part, count: fields.length, makeRows: fieldRows(fields, depth + 1) });
            return this.foldedRows({ ...part, count: atoms.size, makeRows: () => [...atoms].map(([atom, ofAtom]) => this.foldedRows({
                path: part.path + "/" + atom, depth: depth + 1, text: atom, count: ofAtom.length, isOpenAtFirst: isOpen,
                makeRows: fieldRows(ofAtom, depth + 2) })) });
        });
        return [...sigs, ...trees];
    }

    foldedRows({ path, depth, text, count, isOpenAtFirst, makeRows }: FoldedPart): HTMLElement {
        const part = document.createElement("div"), row = treeRow(depth, text), rows = document.createElement("div");
        row.append(textSpan(String(count), "count"));
        const isOpen = () => this.openedParts.get(path) ?? isOpenAtFirst;
        const update = () => {
            row.firstChild!.textContent = isOpen() ? "\u25be" : "\u25b8";
            rows.replaceChildren(...(isOpen() ? makeRows() : []));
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
