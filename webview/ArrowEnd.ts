import type { DrawnArrow } from "./DrawnArrow";
import type { CardArea } from "./GraphPane";
import type { Point } from "./Layout";

export type Side = "top" | "bottom" | "left" | "right";

/** The way beside the outermost card to an end at a card inside it. */
export interface Lane {
    /** The point above or below the outermost card, beside it. */
    corner: Point;
    /** The height of the end. */
    y: number;
    /** 1 when the lane goes down from the corner, and otherwise -1. */
    down: number;
    /** 1 when the card is at the right of the lane, and otherwise -1. */
    inward: number;
}

/** An end of an arrow at the side of a card. */
export class ArrowEnd {
    readonly side: Side;
    point: Point;
    /** The number of the lane beside the outermost card. */
    laneNumber = 0;

    /** The next point is the nearest one of the route. */
    constructor(private readonly arrow: DrawnArrow, private readonly which: "from" | "to", readonly area: CardArea, readonly next: Point) {
        this.side = this.findSide();
        this.point = next;
    }

    get isSideways(): boolean {
        return this.side === "left" || this.side === "right";
    }

    /** The side of the card, and the side of the outermost card, that it shares with other ends. */
    get cardSide(): string {
        return this.arrow[this.which] + this.side;
    }

    get rootSide(): string {
        return this.arrow.ends[this.which] + this.side;
    }

    get lane(): Lane {
        const { root } = this.area, distance = 16 + 9 * this.laneNumber, isAbove = this.next.y < root.y + root.h / 2, isLeft = this.side === "left";
        return {
            corner: { x: isLeft ? root.x - distance : root.x + root.w + distance, y: isAbove ? root.y - 6 : root.y + root.h + 6 },
            y: this.point.y, down: isAbove ? 1 : -1, inward: isLeft ? 1 : -1
        };
    }

    /** Spreads the ends at the same side of a card over that side. */
    static spread(ends: ArrowEnd[]): void {
        const along = ends[0].isSideways ? "y" : "x";
        ends.sort((a, b) => a.next[along] - b.next[along]);
        ends.forEach((end, i) => end.point = end.isSideways ? end.pointBeside(i, ends.length) : end.pointAboveOrBelow(i, ends.length));
    }

    // Arrows to a card inside another one from about above or below come in at
    // the left and go out at the right.
    private findSide(): Side {
        const { root, isPart, y, h } = this.area;
        if (!isPart)
            return this.next.y < y + h / 2 ? "top" : "bottom";
        const fromMiddle = this.next.x - (root.x + root.w / 2);
        if (Math.abs(fromMiddle) < root.w / 3)
            return this.which === "to" ? "left" : "right";
        return fromMiddle < 0 ? "left" : "right";
    }

    private pointBeside(index: number, count: number): Point {
        const { x, y, w, h } = this.area;
        return { x: this.side === "left" ? x : x + w, y: y + Math.min(h * ((index + 1) / (count + 1)), 12 + 14 * index) };
    }

    private pointAboveOrBelow(index: number, count: number): Point {
        const { x, y, w, h } = this.area;
        // A single arrow goes straight down when it can.
        const wanted = count === 1 ? this.next.x : x + w * ((index + 1) / (count + 1));
        return { x: Math.max(x + 14, Math.min(x + w - 14, wanted)), y: this.side === "top" ? y : y + h };
    }
}
