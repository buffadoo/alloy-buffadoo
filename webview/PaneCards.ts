import type { AtomChanges, StepChange, ValueChange } from "./AtomChanges";
import type { BoxContent } from "./BoxContent";
import type { CardActions } from "./CardActions";
import { element } from "./Elements";
import type { Box } from "./Graph";
import type { GraphPane } from "./GraphPane";
import type { TlaTraceValues } from "./TlaTraceValues";
import { splitOutsideBrackets } from "./TlaValue";
import { type VariableChange, changeByStep, changeOfVariable } from "./TlaValueChanges";
import { TlaValueTree } from "./TlaValueTree";
import type { StateVariable } from "./View";

// The colour of the card of a box: its border, or its inside when the border is black.
function cardColor({ border, fill }: Box): string {
    return border === "#000000" ? fill : border;
}

function isGray(color: string): boolean {
    return ["#ffffff", "#000000", "#5e5e5e"].includes(color);
}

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

    /** Both panes have the same format, and a mark at the values that the step changes. */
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
        card.append(...noteElements(content.notes, change.sets), ...this.valueElements(atom, content));
        card.append(...this.partElements(parts));
        card.addEventListener("mouseover", ev => {
            ev.stopPropagation();
            this.actions.highlight(atom);
        });
        card.addEventListener("mouseleave", () => this.actions.highlight(null));
        this.pane.cards.set(atom, card);
        return card;
    }

    // The cards inside a card, below the names of their relations.
    private partElements(parts: Box[]): HTMLElement[] {
        return [...Map.groupBy(parts, ({ partBy }) => partBy ?? "")].flatMap(([name, held]) => [
            ...(name ? [element("div", "parts-name", name)] : []),
            element("div", held.length > 3 ? "parts wide" : "parts", ...held.map(part => this.makeCard(part)))]);
    }

    // The values that cannot change, those that changed, and the others. When there are many,
    // those that did not change are folded, first the ones that cannot.
    private valueElements(atom: string, content: BoxContent): HTMLElement[] {
        const changed = this.changes.valuesOf(atom), fields = this.pane.traceValues ? this.changes.stepOf(atom).fields : new Map<string, StateVariable>();
        const names = [...new Set([...fields.keys(), ...changed.keys(), ...content.values.keys()])];
        const [first, unchanged] = [true, false].map(isChanged => names.filter(name => (changed.has(name) || fields.has(name)) === isChanged));
        const isLong = unchanged.length > PaneCards.mostValues, isFolded = isLong && !this.actions.opened.has(atom);
        const isFixed = (name: string) => content.fixedValues.has(name);
        const shown = isFolded ? unchanged.toSorted((one, other) => Number(isFixed(one)) - Number(isFixed(other))).slice(0, PaneCards.valuesWhenFolded) : unchanged;
        const cells = [...shown.filter(isFixed), ...first, ...shown.filter(name => !isFixed(name))].flatMap(name =>
            [element("span", "name", name), this.valueElement(atom, name, content.valueOf(name))].map((cell, i) => {
                cell.dataset.row = [atom, name, i].join(" ");
                cell.classList.toggle("fixed", isFixed(name));
                return cell;
            }));
        const rows: HTMLElement[] = cells.length > 0 ? [element("div", "values", ...cells)] : [];
        if (isLong)
            rows.push(this.foldButton(atom, isFolded ? unchanged.length - shown.length + " more values" : "Fewer values"));
        return rows;
    }

    private valueElement(atom: string, name: string, value: string): HTMLElement {
        const change = this.changes.valuesOf(atom).get(name), { traceValues } = this.pane;
        if (!traceValues)
            return element("span", "value", change ? element("span", "changed-value", (this.isAfter ? change.after : change.before) || "\u2013") : value);
        const tree = new TlaValueTree(atom + "\n" + name, this.actions.foldedParts, traceValues, this.isAfter), { fields } = this.changes.stepOf(atom);
        const changed = this.changeOf(fields.get(name), change, traceValues), shown = [value, change?.before ?? "", change?.after ?? ""].flatMap(text => splitOutsideBrackets(text, ", "));
        return element("div", "value", ...(changed ? tree.ofChangedValue(changed, shown) : tree.ofValues(splitOutsideBrackets(value, ", "), fields.size > 0)));
    }

    // The graph can have only the changed elements of a set, and the field in the trace has all.
    private changeOf(field: StateVariable | undefined, change: ValueChange | undefined, traceValues: TlaTraceValues): VariableChange | undefined {
        if (field)
            return changeByStep(field, traceValues);
        return change && changeOfVariable(splitOutsideBrackets(change.before, ", "), splitOutsideBrackets(change.after, ", "), traceValues);
    }

    private foldButton(atom: string, text: string): HTMLElement {
        const button = element("button", "fold", text);
        button.addEventListener("click", () => this.actions.toggleValues(atom));
        return button;
    }
}
