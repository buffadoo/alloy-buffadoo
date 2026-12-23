// The places of the cards of a graph: layers from top to bottom, with a layer
// between them for the labels of the arrows. A group of cards without arrows
// to the other cards is laid out by itself, and the groups are placed in rows.
import { layoutGroup } from "./GroupLayout";
import { placeGroups } from "./GroupRows";
import type { Layout, LayoutEdge, Size } from "./Layout";

/** Lays out the cards with these sizes. The ratio is the wanted width divided by the height. */
export function layoutCards(sizes: Map<string, Size>, edges: LayoutEdge[], ratio: number): Layout {
    const groups = connectedGroups([...sizes.keys()], edges).map(names => {
        const inGroup = new Set(names);
        return layoutGroup(new Map(names.map(name => [name, sizes.get(name)!])), edges.filter(e => inGroup.has(e.from)));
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
