import { textSpan } from "./Elements";
import type { FoldedParts } from "./FoldedParts";
import type { GraphLinks } from "./GraphLinks";
import type { ShownInstance } from "./ShownInstance";
import { type StepChanges, kindsOfAtoms } from "./StepChanges";
import { changeLine, fieldLine, foldLine, lineOfName, lineOfTlaVariable, linesOfAtom } from "./TableLines";
import { TlaTraceValues } from "./TlaTraceValues";
import type { OpenedParts } from "./VariableTree";
import type { StateVariable, Trace } from "./View";
import type { VizCards } from "./VizCards";

/** What the selected step changes, in one table by atom. */
export class ChangesTable {
    constructor(private readonly instance: ShownInstance, private readonly cards: VizCards, private readonly links: GraphLinks,
                private readonly stepChanges: StepChanges, private readonly openedParts: OpenedParts,
                private readonly foldedParts: FoldedParts, private readonly onFold: () => void) {}

    // First the changes that the predicates of the step to the state are about,
    // and closed the other changes. A step that changes nothing has no table.
    ofStep(trace: Trace, state: number): HTMLTableElement[] {
        if (this.stepChanges.partsOf(trace, state).changed.length === 0)
            return [];
        const table = document.createElement("table");
        table.className = "changes";
        this.fill(table, trace, state);
        this.links.link(table);
        return [table];
    }

    private fill(table: HTMLTableElement, trace: Trace, state: number): void {
        const { changed, open, others, path, isOpen } = this.stepChanges.partsOf(trace, state);
        const othersLine = foldLine(isOpen, "Other changes (" + others.length + ")", () => {
            this.openedParts.set(path, !isOpen);
            if (this.instance.isGraph)
                this.cards.showChanges(this.stepChanges.forGraphs(trace));
            this.fill(table, trace, state);
            this.onFold();
        });
        table.replaceChildren(...this.linesOf(open, changed, trace), ...(others.length > 0 ? [othersLine] : []),
            ...(isOpen ? this.linesOf(others, changed, trace) : []));
        if (table.querySelector(".before:not(:empty)"))
            table.prepend(changeLine("header", "", ["Before"], ["After"]));
        else
            table.querySelectorAll(".before").forEach(cell => cell.remove());
    }

    // The lines of the changes in the list: for each atom its name, marked when
    // it is new or gone, its fields, and the sets that it got into or left.
    private linesOf(list: StateVariable[], changed: StateVariable[], trace: Trace): HTMLTableRowElement[] {
        const kindOf = kindsOfAtoms(changed), lines = new Map<string, HTMLTableRowElement[]>();
        const add = (atom: string, ...ofAtom: HTMLTableRowElement[]) => lines.set(atom, [...lines.get(atom) ?? [], ...ofAtom]);
        const addSet = (atoms: string[], name: string, before: string, after: string) => atoms.forEach(atom =>
            add(atom, ...(kindOf(atom) === "changed" ? [changeLine("field", name, [before], [after])] : [])));
        for (const { added, removed, name } of list.filter(v => v.isSig)) {
            addSet(added, name, "no", "yes");
            addSet(removed, name, "yes", "no");
        }
        for (const field of list.filter(v => !v.isSig))
            add(field.atom, trace.isTla ? lineOfTlaVariable(field, this.foldedParts, TlaTraceValues.of(trace)) :
                kindOf(field.atom) === "changed" ? fieldLine(field) : changeLine("field", field.field, field.removed, field.added));
        return [...lines].flatMap(([atom, ofAtom]) => linesOfAtom(atom, [this.nameLine(atom, kindOf(atom)), ...ofAtom]));
    }

    private nameLine(atom: string, kind: string): HTMLTableRowElement {
        const line = lineOfName(atom, kind);
        if (this.instance.isGraph && !this.cards.atomNamed(atom))
            line.cells[0].append(textSpan("not in the picture", "missing"));
        return line;
    }
}
