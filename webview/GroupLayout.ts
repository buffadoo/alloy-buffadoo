import { CycleSearch } from "./CycleSearch";
import type { Layout, LayoutEdge, Size } from "./Layout";
import { LayoutRows } from "./LayoutRows";
import type { RowItem } from "./RowItem";
import { RowOrder } from "./RowOrder";
import { RowPlaces } from "./RowPlaces";

function placeItems(rows: RowItem[][]): void {
    const fromTop = rows.map(row => new RowPlaces(row)), fromBottom = fromTop.toReversed(), rounds = 16, lastRounds = 4;
    for (const row of fromTop)
        row.placeNear(row.items.map(() => 0));
    for (let round = 0; round < rounds; round++) {
        const isDown = round % 2 === 0, usesBoth = round >= rounds - lastRounds;
        const connected = (item: RowItem) => usesBoth ? [...item.up, ...item.down] : isDown ? item.up : item.down;
        for (const row of isDown ? fromTop : fromBottom)
            row.placeNearItems(connected);
    }
    fromTop.reduce((y, row) => row.placeAtHeight(y), 0);
}

/** Lays out cards that are connected by arrows. */
export function layoutGroup(sizes: Map<string, Size>, edges: LayoutEdge[]): Layout {
    const links = new CycleSearch([...sizes.keys()], edges).links(), { rows, cards } = new LayoutRows(sizes, links);
    placeItems(new RowOrder(rows).withFewestCrossings());
    const items = rows.flat(), left = Math.min(...items.map(item => item.x - item.w / 2));
    return {
        places: new Map([...cards].map(([name, { x, y, w, h }]) => [name, { x: x - w / 2 - left, y, w, h }])),
        routes: new Map(links.map(link => [link.edge.key, link.routeFrom(left)])),
        width: Math.max(...items.map(item => item.x + item.w / 2)) - left,
        height: Math.max(...items.map(item => item.y + item.h))
    };
}
