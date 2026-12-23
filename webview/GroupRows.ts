import { type Layout, type Point, layoutGaps } from "./Layout";

/** The groups of a graph in rows that are not wider than a limit. */
class GroupRows {
    readonly places: Point[];
    width = 0;
    height = 0;
    private next: Point = { x: 0, y: 0 };

    constructor(groups: Layout[], private readonly limit: number) {
        this.places = groups.map(group => this.placeOf(group));
    }

    private placeOf({ width, height }: Layout): Point {
        if (this.next.x > 0 && this.next.x + width > this.limit)
            this.next = { x: 0, y: this.height + layoutGaps.group };
        const place = this.next;
        this.next = { x: place.x + width + layoutGaps.group, y: place.y };
        this.width = Math.max(this.width, place.x + width);
        this.height = Math.max(this.height, place.y + height);
        return place;
    }

    /** The scale at which the rows fit a pane of the wanted ratio. */
    scaleIn(ratio: number): number {
        return Math.min(ratio / this.width, 1 / this.height);
    }
}

/** Places the groups in rows, of the width that fits the wanted ratio best. */
export function placeGroups(groups: Layout[], ratio: number): Layout {
    groups.sort((a, b) => b.height - a.height || b.width - a.width);
    let widest = 0;
    const limits = groups.map(group => widest += group.width + layoutGaps.group);
    const best = [widest, ...limits].map(limit => new GroupRows(groups, limit)).reduce((a, b) => b.scaleIn(ratio) > a.scaleIn(ratio) ? b : a);
    const layout: Layout = { places: new Map(), routes: new Map(), width: best.width, height: best.height };
    groups.forEach((group, i) => {
        const { x, y } = best.places[i], moved = <P extends Point>(point: P) => ({ ...point, x: point.x + x, y: point.y + y });
        for (const [name, place] of group.places)
            layout.places.set(name, moved(place));
        for (const [key, route] of group.routes)
            layout.routes.set(key, { ...route, points: route.points.map(moved) });
    });
    return layout;
}
