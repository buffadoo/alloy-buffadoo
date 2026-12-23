import type { LayoutEdge, Route } from "./Layout";
import type { RowItem } from "./RowItem";

/** An edge in the direction from its upper to its lower card. */
export class LayoutLink {
    /** The items between the two cards. */
    readonly items: RowItem[] = [];

    constructor(readonly edge: LayoutEdge, private readonly isTurned: boolean) {}

    get up(): string {
        return this.isTurned ? this.edge.to : this.edge.from;
    }

    get down(): string {
        return this.isTurned ? this.edge.from : this.edge.to;
    }

    /** The route in the direction of the edge, in a drawing that begins at the left. */
    routeFrom(left: number): Route {
        const points = this.items.map(item => ({ x: item.x - left, y: item.y + item.h / 2 }));
        const label = this.items.findIndex(item => item.kind === "label");
        return this.isTurned ? { points: points.reverse(), label: points.length - 1 - label } : { points, label };
    }
}
