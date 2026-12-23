import type { LayoutEdge } from "./Layout";
import { LayoutLink } from "./LayoutLink";

/** The search for the edges that go back to a card on the path to them. */
export class CycleSearch {
    private readonly edgesFrom: Map<string, LayoutEdge[]>;
    private readonly states = new Map<string, "open" | "done">();
    private readonly closing = new Set<LayoutEdge>();

    constructor(private readonly names: string[], private readonly edges: LayoutEdge[]) {
        this.edgesFrom = Map.groupBy(edges, edge => edge.from);
    }

    /** The edges as links without cycles: an edge that closes a cycle is turned. */
    links(): LayoutLink[] {
        // The cards without arrows to them are visited first.
        const targets = new Set(this.edges.map(e => e.to));
        for (const name of [...this.names.filter(n => !targets.has(n)), ...this.names])
            if (!this.states.has(name))
                this.visit(name);
        return this.edges.map(edge => new LayoutLink(edge, this.closing.has(edge)));
    }

    private visit(name: string): void {
        this.states.set(name, "open");
        for (const edge of this.edgesFrom.get(name) ?? [])
            if (this.states.get(edge.to) === "open")
                this.closing.add(edge);
            else if (!this.states.has(edge.to))
                this.visit(edge.to);
        this.states.set(name, "done");
    }
}
