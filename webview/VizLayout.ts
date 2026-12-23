// The places of the cards of a graph: layers from top to bottom, with a layer
// between them for the labels of the arrows. A group of cards without arrows
// to the other cards is laid out by itself, and the groups are placed in rows.
//
// layoutCards(sizes, edges, ratio) gives {places, routes, width, height}:
// sizes maps the name of each card to {w, h}, an edge is {key, from, to,
// labelSize}, ratio is the wanted width divided by the height, places maps a
// name to its {x, y, w, h}, and routes maps the key of an edge to the points
// between its ends and the place of its label.
export interface Size {
    w: number;
    h: number;
}

export interface Point {
    x: number;
    y: number;
}

export type Area = Point & Size;

export interface LayoutEdge {
    key: string;
    from: string;
    to: string;
    labelSize: Size;
}

export interface Route {
    points: Point[];
    /** The index of the point of the label. */
    label: number;
}

export interface Layout {
    places: Map<string, Area>;
    routes: Map<string, Route>;
    width: number;
    height: number;
}

/** An edge in the direction from its upper to its lower card. */
interface Link {
    edge: LayoutEdge;
    up: string;
    down: string;
    /** The items between the two cards. */
    items: RowItem[];
}

/** A card, a label, or a point where a long arrow passes. Only a card has a name. */
interface RowItem extends Area {
    name?: string;
    isLabel?: boolean;
    layer: number;
    up: RowItem[];
    down: RowItem[];
    /** The index in the row. */
    at: number;
    averageAt: number;
}

const layoutGaps = { card: 48, layer: 30, group: 56, thin: 14 };

export function layoutCards(sizes: Map<string, Size>, edges: LayoutEdge[], ratio: number): Layout {
    const groups = connectedGroups([...sizes.keys()], edges).map(names => {
        const inGroup = new Set(names);
        return layoutGroup(names, sizes, edges.filter(e => inGroup.has(e.from)));
    });
    return placeGroups(groups, ratio);
}

function connectedGroups(names: string[], edges: LayoutEdge[]): string[][] {
    const neighbours = new Map(names.map((name): [string, string[]] => [name, []]));
    for (const { from, to } of edges) {
        neighbours.get(from)!.push(to);
        neighbours.get(to)!.push(from);
    }
    const seen = new Set<string>();
    return names.filter(name => !seen.has(name)).map(name => reachable(name, neighbours, seen)).filter(group => group.length > 0);
}

// The names that can be reached from the name and are not seen yet.
function reachable(name: string, neighbours: Map<string, string[]>, seen: Set<string>): string[] {
    const group: string[] = [], todo = [name];
    while (todo.length > 0) {
        const next = todo.pop()!;
        if (seen.has(next))
            continue;
        seen.add(next);
        group.push(next);
        todo.push(...neighbours.get(next)!);
    }
    return group;
}

// The edges without cycles: an edge back to a card on the path to it is turned.
function withoutCycles(names: string[], edges: LayoutEdge[]): Link[] {
    const out = new Map(names.map((name): [string, LayoutEdge[]] => [name, []]));
    const state = new Map<string, "open" | "done">(), turned = new Set<LayoutEdge>();
    for (const e of edges)
        out.get(e.from)!.push(e);
    const visit = (name: string) => {
        state.set(name, "open");
        for (const e of out.get(name)!)
            if (state.get(e.to) === "open")
                turned.add(e);
            else if (!state.has(e.to))
                visit(e.to);
        state.set(name, "done");
    };
    // The cards without arrows to them are visited first.
    const targets = new Set(edges.map(e => e.to));
    for (const name of [...names.filter(n => !targets.has(n)), ...names])
        if (!state.has(name))
            visit(name);
    return edges.map(e => turned.has(e) ? { edge: e, up: e.to, down: e.from, items: [] } : { edge: e, up: e.from, down: e.to, items: [] });
}

// The layer of each card. Cards are in even layers, and labels between them.
function layersOf(names: string[], links: Link[]): Map<string, number> {
    const layer = new Map(names.map(name => [name, 0]));
    const isTooHigh = ({ up, down }: Link) => layer.get(down)! < layer.get(up)! + 2;
    while (links.some(isTooHigh))
        for (const link of links.filter(isTooHigh))
            layer.set(link.down, Math.max(layer.get(link.down)!, layer.get(link.up)! + 2));
    // A card without arrows to it is placed just above the first card below it.
    const hasUp = new Set(links.map(link => link.down)), below = Map.groupBy(links, link => link.up);
    for (const name of names.filter(n => !hasUp.has(n) && below.has(n)))
        layer.set(name, Math.min(...below.get(name)!.map(link => layer.get(link.down)!)) - 2);
    return layer;
}

// The rows of items: cards, labels, and the points where long arrows pass.
function makeRows(names: string[], sizes: Map<string, Size>, links: Link[]): { rows: RowItem[][], cards: Map<string, RowItem> } {
    const layer = layersOf(names, links), rows: RowItem[][] = [];
    const add = (at: number, content: Size & Pick<RowItem, "name" | "isLabel">) => {
        const item: RowItem = { ...content, layer: at, up: [], down: [], at: 0, averageAt: 0, x: 0, y: 0 };
        (rows[at] ??= []).push(item);
        return item;
    };
    const cards = new Map(names.map(name => [name, add(layer.get(name)!, { name: name, ...sizes.get(name)! })]));
    const connect = (a: RowItem, b: RowItem) => {
        a.down.push(b);
        b.up.push(a);
    };
    for (const link of links) {
        const from = cards.get(link.up)!, to = cards.get(link.down)!, middle = Math.floor((from.layer + to.layer) / 4) * 2 + 1;
        const labelLayer = Math.min(middle, to.layer - 1);
        let last = from;
        for (let at = from.layer + 1; at < to.layer; at++) {
            const item = add(at, at === labelLayer ? { isLabel: true, ...link.edge.labelSize } : { w: layoutGaps.thin, h: 0 });
            link.items.push(item);
            connect(last, item);
            last = item;
        }
        connect(last, to);
    }
    return { rows: Array.from(rows, row => row ?? []), cards };
}

// The number of pairs of lines from a row to the row below it that cross. The
// lines are counted from left to right, in a Fenwick tree of their lower ends,
// so that a graph with many arrows does not compare each line with all others.
function crossings(upper: RowItem[]): number {
    const ends = upper.flatMap(item => item.down.map(other => other.at).sort((a, b) => a - b));
    const tree = new Int32Array(Math.max(0, ...ends.map(end => end + 1)) + 1);
    let count = 0;
    ends.forEach((end, seen) => {
        let notToTheRight = 0;
        for (let i = end + 1; i > 0; i -= i & -i)
            notToTheRight += tree[i];
        count += seen - notToTheRight;
        for (let i = end + 1; i < tree.length; i += i & -i)
            tree[i]++;
    });
    return count;
}

// Orders the items of each row by the average place of the items they are
// connected to, down and up in turn, and keeps the order with the fewest crossings.
function orderRows(rows: RowItem[][]): void {
    const number = (row: RowItem[]) => row.forEach((item, i) => item.at = i);
    const total = () => rows.reduce((sum, row) => sum + crossings(row), 0);
    rows.forEach(number);
    let best = rows.map(row => [...row]), fewest = total();
    for (let round = 0; round < 12 && fewest > 0; round++) {
        const side = round % 2 === 0 ? "up" : "down";
        for (const row of side === "up" ? rows : [...rows].reverse()) {
            for (const item of row)
                item.averageAt = item[side].length === 0 ? item.at : item[side].reduce((sum, other) => sum + other.at, 0) / item[side].length;
            row.sort((a, b) => a.averageAt - b.averageAt);
            number(row);
        }
        const count = total();
        if (count < fewest) {
            fewest = count;
            best = rows.map(row => [...row]);
        }
    }
    best.forEach((row, i) => {
        rows[i] = row;
        number(row);
    });
}

// The offset of each item of a row from the first when they are side by side.
function closestOffsets(row: RowItem[]): number[] {
    const gap = (a: RowItem, b: RowItem) => (a.w + b.w) / 2 + (a.name || b.name ? layoutGaps.card : layoutGaps.thin);
    const offsets = [0];
    for (let i = 1; i < row.length; i++)
        offsets.push(offsets[i - 1] + gap(row[i - 1], row[i]));
    return offsets;
}

// The places closest to the wanted ones, in the least squares, at which the
// items of a row keep their order and distance, given by the closest offsets.
function spreadRow(row: RowItem[], offsets: number[], wanted: number[]): void {
    interface Block { sum: number; weight: number; count: number }
    const blocks: Block[] = [], average = (block: Block) => block.sum / block.weight;
    row.forEach((item, i) => {
        // Straight long arrows matter more than cards in the middle.
        const weight = item.name ? 1 : 3;
        let block = { sum: (wanted[i] - offsets[i]) * weight, weight: weight, count: 1 };
        while (blocks.length > 0 && average(blocks.at(-1)!) >= average(block)) {
            const before = blocks.pop()!;
            block = { sum: before.sum + block.sum, weight: before.weight + block.weight, count: before.count + block.count };
        }
        blocks.push(block);
    });
    const starts = blocks.flatMap(block => Array<number>(block.count).fill(average(block)));
    row.forEach((item, i) => item.x = starts[i] + offsets[i]);
}

function averageX(items: RowItem[], otherwise: number): number {
    return items.length === 0 ? otherwise : items.reduce((sum, item) => sum + item.x, 0) / items.length;
}

function placeRows(rows: RowItem[][]): void {
    const offsets = new Map(rows.map(row => [row, closestOffsets(row)]));
    for (const row of rows)
        spreadRow(row, offsets.get(row)!, row.map(() => 0));
    const fromTop = [...rows], fromBottom = [...rows].reverse(), rounds = 16, lastRounds = 4;
    for (let round = 0; round < rounds; round++) {
        const isDown = round % 2 === 0, usesBoth = round >= rounds - lastRounds;
        const connected = (item: RowItem) => usesBoth ? [...item.up, ...item.down] : isDown ? item.up : item.down;
        for (const row of isDown ? fromTop : fromBottom)
            spreadRow(row, offsets.get(row)!, row.map(item => averageX(connected(item), item.x)));
    }
    placeDown(rows);
}

// Places the rows below each other, with the labels in the middle of their row.
function placeDown(rows: RowItem[][]): void {
    let y = 0;
    for (const row of rows) {
        const height = Math.max(0, ...row.map(item => item.h));
        for (const item of row)
            item.y = item.name ? y : y + (height - item.h) / 2;
        y += height + layoutGaps.layer;
    }
}

function layoutGroup(names: string[], sizes: Map<string, Size>, edges: LayoutEdge[]): Layout {
    const links = withoutCycles(names, edges);
    const { rows, cards } = makeRows(names, sizes, links);
    orderRows(rows);
    placeRows(rows);
    const items = rows.flat(), left = Math.min(...items.map(item => item.x - item.w / 2));
    const places = new Map([...cards].map(([name, { x, y, w, h }]) => [name, { x: x - w / 2 - left, y, w, h }]));
    const routes = new Map(links.map((link): [string, Route] => {
        const points = link.items.map(item => ({ x: item.x - left, y: item.y + item.h / 2 }));
        const label = link.items.findIndex(item => item.isLabel);
        const isTurned = link.up !== link.edge.from;
        return [link.edge.key, { points: isTurned ? points.reverse() : points, label: isTurned ? points.length - 1 - label : label }];
    }));
    return { places, routes, width: Math.max(...items.map(item => item.x + item.w / 2)) - left,
             height: Math.max(...items.map(item => item.y + item.h)) };
}

// Places the groups in rows, of the width that fits the wanted ratio best.
function placeGroups(groups: Layout[], ratio: number): Layout {
    groups.sort((a, b) => b.height - a.height || b.width - a.width);
    const inRows = (limit: number) => {
        let x = 0, y = 0, rowHeight = 0, width = 0;
        const at = groups.map(group => {
            if (x > 0 && x + group.width > limit) {
                x = 0;
                y += rowHeight + layoutGaps.group;
                rowHeight = 0;
            }
            const place = { x: x, y: y };
            x += group.width + layoutGaps.group;
            rowHeight = Math.max(rowHeight, group.height);
            width = Math.max(width, x - layoutGaps.group);
            return place;
        });
        return { at, width, height: y + rowHeight };
    };
    let widest = 0;
    const limits = groups.map(group => widest += group.width + layoutGaps.group);
    // The scale at which a drawing fits a pane of the wanted ratio.
    const scale = (drawing: { width: number, height: number }) => Math.min(ratio / drawing.width, 1 / drawing.height);
    const best = limits.map(inRows).reduce((a, b) => scale(b) > scale(a) ? b : a, inRows(widest));
    const places = new Map<string, Area>(), routes = new Map<string, Route>();
    groups.forEach((group, i) => {
        const { x, y } = best.at[i], moved = <P extends Point>(point: P) => ({ ...point, x: point.x + x, y: point.y + y });
        for (const [name, place] of group.places)
            places.set(name, moved(place));
        for (const [key, route] of group.routes)
            routes.set(key, { ...route, points: route.points.map(moved) });
    });
    return { places, routes, width: best.width, height: best.height };
}
