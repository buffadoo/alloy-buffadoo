import { elementById, textButton } from "./Elements";
import type { Extension } from "./Extension";
import type { GraphState } from "./Graph";
import { type FilterKind, GraphFilter, sigOf } from "./GraphFilter";
import { menuItem } from "./Menus";
import type { View } from "./View";
import { withoutModulePaths } from "./ModelNames";
import type { VizCards } from "./VizCards";

const ruleTexts: Record<FilterKind, (name: string) => string> = {
    around: name => "Only " + name + " and its neighbours", atom: name => "Without " + name,
    sig: name => "Without all " + name, relation: name => "Without the arrows " + name,
    onlyRelation: name => "Only the arrows " + name
};

/** What the user hides in the graphs, with the items and the buttons that change it. */
export class GraphFilters {
    private readonly line = elementById("filters");
    private readonly filter: GraphFilter;

    constructor(private readonly extension: Extension, private readonly cards: VizCards, private readonly onChange: () => void) {
        this.filter = new GraphFilter(extension.filterRules);
    }

    apply(graphs: GraphState[]): GraphState[] {
        return this.filter.apply(graphs);
    }

    // What a right click on a card or an arrow can hide in the graphs.
    itemsAt(target: Element): HTMLElement[] {
        const atom = target.closest<HTMLElement>(".card")?.dataset.atom;
        const relation = target.closest<HTMLElement>("[data-relation]")?.dataset.relation;
        const items = atom !== undefined ? this.itemsOfAtom(atom) : relation !== undefined ? this.itemsOfRelation(relation) : [];
        return this.filter.rules.length === 0 ? items : [...items, menuItem("Show Everything", () => this.change(() => this.filter.clear()))];
    }

    // The line above the graphs that says what is hidden. A click on a rule removes it.
    showRules(view: View | null): void {
        const rules = view ? this.filter.rules : [], graphs = view ? view.panes.flatMap(({ graph }) => graph ?? []) : [];
        this.line.classList.toggle("on", rules.length > 0);
        const buttons = rules.map(rule => {
            const missing = this.filter.isShown(rule, graphs) ? "" : " (not in this graph)";
            return textButton(ruleTexts[rule.kind](rule.name) + missing + " \u00d7", "Remove this filter",
                () => this.change(() => this.filter.remove(rule)), "rule");
        });
        this.line.replaceChildren(...(rules.length > 0 ? ["Filters:", ...buttons,
            textButton("Show everything", "", () => this.change(() => this.filter.clear()), "fold")] : []));
    }

    private itemsOfAtom(atom: string): HTMLElement[] {
        const name = this.cards.nameOf(atom), sig = sigOf(atom);
        const items = [this.item("Show Only " + name + " and Its Neighbours", "around", atom, name), this.item("Hide " + name, "atom", atom, name)];
        if (sig && [...this.cards.atoms].filter(other => sigOf(other) === sig).length > 1)
            items.push(this.item("Hide All " + withoutModulePaths(sig), "sig", sig, withoutModulePaths(sig)));
        return items;
    }

    private itemsOfRelation(relation: string): HTMLElement[] {
        const name = withoutModulePaths(relation);
        return [this.item("Hide the Arrows " + name, "relation", relation, name),
                this.item("Show Only the Arrows " + name, "onlyRelation", relation, name)];
    }

    private item(text: string, kind: FilterKind, value: string, name: string): HTMLElement {
        return menuItem(text, () => this.change(() => this.filter.add({ kind, value, name })));
    }

    private change(change: () => void): void {
        change();
        this.extension.keepFilterRules(this.filter.rules);
        this.cards.view.isFitted = true;
        this.onChange();
    }
}
