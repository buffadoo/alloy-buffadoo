import type { Point } from "./Layout";

/** What the mouse does between pressing and releasing its button. */
export interface CardDrag {
    /** The distance is that since the last move. */
    move(distance: Point, event: PointerEvent): void;
    stop(event: PointerEvent): void;
}
