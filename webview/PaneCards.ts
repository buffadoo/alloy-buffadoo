import type { AtomChanges, StepChange, ValueChange } from "./AtomChanges";
import type { BoxContent } from "./BoxContent";
import type { CardActions } from "./CardActions";
import { element } from "./Elements";
import type { Box } from "./Graph";
import type { GraphPane } from "./GraphPane";
import { splitOutsideBrackets } from "./TlaValue";
import { type PartChange, changedPartsOfVariable, partsChangedByStep } from "./TlaValueChanges";
import { TlaValueTree } from "./TlaValueTree";

// The colour of the card of a box: its border, or its inside when the border is black.
function cardColor({ border, fill }: Box): string {
    return border === "#000000" ? fill : border;
}

function isGray(color: string): boolean {
    return ["#ffffff", "#000000", "#5e5e5e"].includes(color);
}

function valueElement(value: string, change: ValueChange | undefined): HTMLElement {
    if (!change)
        return element("span", "value", value);
    return element("span", "value", element("span", "old", change.before), " \u2192 ", element("b", "", change.after));
}

// The label of the sets of an atom as one label for each set, in the colour of
// the change when the atom gets into the set or leaves it.
function noteElements(notes: string[], sets: StepChange["sets"]): HTMLElement[] {
    return notes.flatMap(note => note.split(", ")).map(set => element("span", "card-note " + (sets.get(set) || ""), set));
}

function titleElement({ title }: BoxContent, { kind }: StepChange): HTMLElement {
    return element("div", "card-title", title, ...(["new", "gone"].includes(kind) ? [element("span", "mark", kind)] : []));
}

/** The cards of the boxes in a pane. */
export class PaneCards {
    private static readonly mostValues = 4;
    private static readonly valuesWhenFolded = 2;

    /** Only the pane after the step shows the values that changed as a change. */
    constructor(private readonly pane: GraphPane, private readonly changes: AtomChanges, private readonly isAfter: boolean,
                private readonly actions: CardActions) {}

    add(): void {
        for (const box of this.pane.graph.boxes) {
            const card = this.makeCard(box);
            card.classList.add("root");
            this.pane.world.append(card);
            this.pane.roots.set(box.atom, card);
        }
    }

    private makeCard(box: Box): HTMLElement {
        const { atom, parts } = box, { content } = this.pane.boxes.get(atom)!, change = this.changes.stepOf(atom);
        const card = element("div", "card " + change.kind, titleElement(content, change));
        card.style.setProperty("--hue", cardColor(box));
        card.classList.toggle("plain", isGray(cardColor(box)));
        card.dataset.atom = atom;
        if (content.kind)
            card.append(element("div", "card-kind", content.kind));
        card.append(...noteElements(content.notes, change.sets), ...this.valueElements(atom, content.values));
        if (parts.length > 0)
            card.append(element("div", parts.length > 3 ? "parts wide" : "parts", ...parts.map(part => this.makeCard(part))));
        card.addEventListener("mouseover", ev => {
            ev.stopPropagation();
            this.actions.highlight(atom);
        });
        card.addEventListener("mouseleave", () => this.actions.highlight(null));
        this.pane.cards.set(atom, card);
        return card;
    }

    // The values that changed, and the others folded when there are many.
    private valueElements(atom: string, values: Map<string, string>): HTMLElement[] {
        const changed = this.changes.valuesOf(atom), emptied = this.isAfter && this.pane.isTla ? this.changes.emptiedFieldsOf(atom, values) : [];
        const [first, unchanged] = [true, false].map(isChanged => [...values.keys()].filter(name => changed.has(name) === isChanged));
        const isLong = unchanged.length > PaneCards.mostValues, isFolded = isLong && !this.actions.opened.has(atom);
        const shown = isFolded ? unchanged.slice(0, PaneCards.valuesWhenFolded) : unchanged;
        const cells = [...first, ...emptied, ...shown].flatMap(name =>
            [element("span", "name", name), this.valueElement(atom, name, values.get(name) ?? "")]);
        const rows: HTMLElement[] = cells.length > 0 ? [element("div", "values", ...cells)] : [];
        if (isLong)
            rows.push(this.foldButton(atom, isFolded ? unchanged.length - shown.length + " more values" : "Fewer values"));
        return rows;
    }

    private valueElement(atom: string, name: string, value: string): HTMLElement {
        const change = this.isAfter ? this.changes.valuesOf(atom).get(name) ?? (value ? undefined : { before: "", after: "" }) : undefined;
        if (!this.pane.isTla)
            return valueElement(value, change);
        const tree = new TlaValueTree(atom + "\n" + name, this.actions.foldedParts);
        return element("div", "value", ...(change ? tree.ofChanges(this.changedParts(atom, name, change)) : tree.ofValues(splitOutsideBrackets(value, ", "))));
    }

    // The graph can have only the changed elements of a set, and the field in the trace has all.
    private changedParts(atom: string, name: string, { before, after }: ValueChange): PartChange[] {
        const field = this.changes.stepOf(atom).fields.get(name);
        return field ? partsChangedByStep(field) : changedPartsOfVariable(splitOutsideBrackets(before, ", "), splitOutsideBrackets(after, ", "));
    }

    private foldButton(atom: string, text: string): HTMLElement {
        const button = element("button", "fold", text);
        button.addEventListener("click", () => this.actions.toggleValues(atom));
        return button;
    }
}
