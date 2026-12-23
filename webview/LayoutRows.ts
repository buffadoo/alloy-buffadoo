import { type Size, layoutGaps } from "./Layout";
import type { LayoutLink } from "./LayoutLink";
import { RowItem } from "./RowItem";

// The layer of each card. Cards are in even layers, and labels between them.
function layersOf(names: string[], links: LayoutLink[]): Map<string, number> {
    const layer = new Map(names.map(name => [name, 0]));
    const isTooHigh = ({ up, down }: LayoutLink) => layer.get(down)! < layer.get(up)! + 2;
    while (links.some(isTooHigh))
        for (const link of links.filter(isTooHigh))
            layer.set(link.down, Math.max(layer.get(link.down)!, layer.get(link.up)! + 2));
    // A card without arrows to it is placed just above the first card below it.
    const hasUp = new Set(links.map(link => link.down)), below = Map.groupBy(links, link => link.up);
    for (const name of names.filter(n => !hasUp.has(n) && below.has(n)))
        layer.set(name, Math.min(...below.get(name)!.map(link => layer.get(link.down)!)) - 2);
    return layer;
}

/** The rows of items: cards, labels, and the points where long arrows pass. */
export class LayoutRows {
    readonly rows: RowItem[][] = [];
    readonly cards: Map<string, RowItem>;

    constructor(sizes: Map<string, Size>, links: LayoutLink[]) {
        const layers = layersOf([...sizes.keys()], links);
        this.cards = new Map([...sizes].map(([name, size]) => [name, this.add(new RowItem("card", layers.get(name)!, size))]));
        for (const link of links)
            this.addItemsOf(link);
        this.rows = Array.from(this.rows, row => row ?? []);
    }

    private add(item: RowItem): RowItem {
        (this.rows[item.layer] ??= []).push(item);
        return item;
    }

    // Adds an item in each layer between the cards of a link, and its label in about the middle one.
    private addItemsOf(link: LayoutLink): void {
        const from = this.cards.get(link.up)!, to = this.cards.get(link.down)!, middle = Math.floor((from.layer + to.layer) / 4) * 2 + 1;
        const labelLayer = Math.min(middle, to.layer - 1);
        for (let layer = from.layer + 1; layer < to.layer; layer++)
            link.items.push(this.add(layer === labelLayer ? new RowItem("label", layer, link.edge.labelSize)
                : new RowItem("passage", layer, { w: layoutGaps.thin, h: 0 })));
        const path = [from, ...link.items, to];
        path.slice(1).forEach((item, i) => path[i].connectDownTo(item));
    }
}
