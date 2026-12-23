import type { AtomChanges } from "./AtomChanges";
import { DrawnArrow } from "./DrawnArrow";
import type { GraphPane } from "./GraphPane";
import type { LayoutEdge } from "./Layout";

/** The arrows of all panes. An arrow with the same ends and relation in two panes is one arrow. */
export class GraphArrows {
    private readonly arrows: DrawnArrow[];

    constructor(panes: GraphPane[], changes: AtomChanges) {
        const arrows = new Map<string, DrawnArrow>(), panesOf = new Map<string, Set<GraphPane>>();
        for (const pane of panes)
            for (const drawn of pane.graph.edges.map(edge => new DrawnArrow(edge, pane))) {
                if (!arrows.has(drawn.key)) {
                    arrows.set(drawn.key, drawn);
                    panesOf.set(drawn.key, new Set());
                }
                panesOf.get(drawn.key)!.add(pane);
            }
        this.arrows = [...arrows.values()];
        for (const arrow of this.arrows)
            arrow.addLabels(panesOf.get(arrow.key)!, panes, changes);
    }

    in(pane: GraphPane): DrawnArrow[] {
        return this.arrows.filter(arrow => arrow.labels.has(pane));
    }

    /** The atoms at the ends of the arrows of an atom. */
    neighboursOf(atom: string | null): Set<string> {
        return new Set(this.arrows.map(arrow => arrow.atoms).filter(atoms => atoms.some(name => name === atom)).flat());
    }

    /** The arrows between different outermost cards. */
    layoutEdges(): LayoutEdge[] {
        return this.arrows.filter(({ ends }) => ends.from !== ends.to)
            .map(({ key, ends, labelSize }) => ({ key, ...ends, labelSize }));
    }
}
