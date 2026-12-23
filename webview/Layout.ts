// What the layout of a graph gets and gives.

export interface Size {
    w: number;
    h: number;
}

export interface Point {
    x: number;
    y: number;
}

export type Area = Point & Size;

/** An arrow between two cards. */
export interface LayoutEdge {
    key: string;
    from: string;
    to: string;
    labelSize: Size;
}

/** The points of an arrow between its ends. */
export interface Route {
    points: Point[];
    /** The index of the point of the label. */
    label: number;
}

/** The places of the cards by their names, and the routes of the arrows by their keys. */
export interface Layout {
    places: Map<string, Area>;
    routes: Map<string, Route>;
    width: number;
    height: number;
}

export const layoutGaps = { card: 48, layer: 30, group: 56, thin: 14 };
