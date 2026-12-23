import type { AtomChanges } from "./AtomChanges";
import { element } from "./Elements";
import type { Arrow } from "./Graph";
import type { GraphPane } from "./GraphPane";
import type { Size } from "./Layout";
import { withoutModulePaths } from "./ModelNames";

/** An arrow with the panes that it is in. */
export class DrawnArrow {
    readonly from: string;
    readonly to: string;
    readonly key: string;
    readonly isBoth: boolean;
    /** The atoms of the outermost cards at the ends. */
    readonly ends: { from: string, to: string };
    readonly labels = new Map<GraphPane, HTMLElement>();
    /** The classes that tell whether the step adds or removes the arrow. */
    sign = "";

    /** The pane is one that the arrow is in. An arrow with only a head at "from" is turned. */
    constructor(private readonly arrow: Arrow, pane: GraphPane) {
        const [atFrom, atTo] = arrow.heads;
        [this.from, this.to] = atFrom && !atTo ? [arrow.to, arrow.from] : [arrow.from, arrow.to];
        this.isBoth = atFrom && atTo;
        this.key = JSON.stringify([this.from, this.to, arrow.relation, arrow.label]);
        this.ends = { from: pane.rootAtomOf(this.from), to: pane.rootAtomOf(this.to) };
    }

    get relation(): string {
        return this.arrow.relation;
    }

    get color(): string {
        return this.arrow.color;
    }

    get atoms(): string[] {
        return [this.from, this.to];
    }

    get isContradiction(): boolean {
        return this.arrow.isBold && this.arrow.color === "#ff0000";
    }

    /** The size of its label, which is the same in all panes. */
    get labelSize(): Size {
        const [label] = this.labels.values();
        return { w: label.offsetWidth, h: label.offsetHeight };
    }

    /** Adds the label to the panes that the arrow is in. */
    addLabels(arrowPanes: Set<GraphPane>, allPanes: GraphPane[], changes: AtomChanges): void {
        this.sign = this.signIn(arrowPanes, allPanes);
        if (this.sign && this.atoms.some(atom => changes.stepOf(atom).kind))
            this.sign += " in-table";
        for (const pane of arrowPanes) {
            const label = this.makeLabel();
            pane.world.append(label);
            this.labels.set(pane, label);
        }
    }

    private signIn(arrowPanes: Set<GraphPane>, allPanes: GraphPane[]): "" | "added" | "removed" {
        if (allPanes.length !== 2 || arrowPanes.size === 2)
            return "";
        return arrowPanes.has(allPanes[1]) ? "added" : "removed";
    }

    private makeLabel(): HTMLElement {
        const label = element("div", "edge-label " + this.sign, withoutModulePaths(this.arrow.label));
        label.classList.toggle("contradiction", this.isContradiction);
        label.style.setProperty("--hue", this.color);
        label.hidden = this.arrow.label === "";
        label.dataset.relation = this.relation;
        return label;
    }
}
