import type { Area, Size } from "./Layout";

/** A card, a label, or a point where a long arrow passes. */
type ItemKind = "card" | "label" | "passage";

/** An item in a layer of a graph. Its x is in its middle, and its y at its top. */
export class RowItem implements Area {
    x = 0;
    y = 0;
    readonly w: number;
    readonly h: number;
    /** The items above and below it that it is connected to. */
    readonly up: RowItem[] = [];
    readonly down: RowItem[] = [];
    /** The index in the row. */
    at = 0;
    averageAt = 0;

    constructor(readonly kind: ItemKind, readonly layer: number, { w, h }: Size) {
        this.w = w;
        this.h = h;
    }

    get isCard(): boolean {
        return this.kind === "card";
    }

    connectDownTo(lower: RowItem): void {
        this.down.push(lower);
        lower.up.push(this);
    }

    /** The average index of the items on a side, or its own index without any. */
    averageIndexOf(side: "up" | "down"): number {
        const items = this[side];
        return items.length === 0 ? this.at : items.reduce((sum, item) => sum + item.at, 0) / items.length;
    }
}
