import { layoutGaps } from "./Layout";
import type { RowItem } from "./RowItem";

/** Neighbouring items of a row that touch each other. */
interface Block {
    sum: number;
    weight: number;
    count: number;
}

function average({ sum, weight }: Block): number {
    return sum / weight;
}

function distanceBetween(a: RowItem, b: RowItem): number {
    return (a.w + b.w) / 2 + (a.isCard || b.isCard ? layoutGaps.card : layoutGaps.thin);
}

/** The places of the items of one row, which keep their order. */
export class RowPlaces {
    /** The offset of each item from the first when they are side by side. */
    private readonly offsets = [0];

    constructor(readonly items: RowItem[]) {
        for (let i = 1; i < items.length; i++)
            this.offsets.push(this.offsets[i - 1] + distanceBetween(items[i - 1], items[i]));
    }

    // Places the items closest to the wanted places, in the least squares,
    // at which they keep their order and distance.
    placeNear(wanted: number[]): void {
        const blocks: Block[] = [];
        this.items.forEach((item, i) => {
            // Straight long arrows matter more than cards in the middle.
            const weight = item.isCard ? 1 : 3;
            let block = { sum: (wanted[i] - this.offsets[i]) * weight, weight, count: 1 };
            while (blocks.length > 0 && average(blocks.at(-1)!) >= average(block)) {
                const before = blocks.pop()!;
                block = { sum: before.sum + block.sum, weight: before.weight + block.weight, count: before.count + block.count };
            }
            blocks.push(block);
        });
        const starts = blocks.flatMap(block => Array<number>(block.count).fill(average(block)));
        this.items.forEach((item, i) => item.x = starts[i] + this.offsets[i]);
    }

    /** Places each item near the average place of the items that it is connected to. */
    placeNearItems(connectedTo: (item: RowItem) => RowItem[]): void {
        this.placeNear(this.items.map(item => {
            const connected = connectedTo(item);
            return connected.length === 0 ? item.x : connected.reduce((sum, { x }) => sum + x, 0) / connected.length;
        }));
    }

    /** Places the row at a height, with the labels in its middle, and gives the height of the next row. */
    placeAtHeight(y: number): number {
        const height = Math.max(0, ...this.items.map(item => item.h));
        for (const item of this.items)
            item.y = item.isCard ? y : y + (height - item.h) / 2;
        return y + height + layoutGaps.layer;
    }
}
