// The graphs that the server sends for the modern look, as graph_json of
// alloy-cpp writes them: boxes and arrows without places.

import type { TlaTraceValues } from "./TlaTraceValues";

export interface Box {
    atom: string;
    lines: string[];
    /** The index of the title in the lines. */
    titleLine: number;
    fill: string;
    border: string;
    isBold: boolean;
    parts: Box[];
    /** The name of the relation or variable by which it is a part of another box. */
    partBy?: string;
    /** The values by name, when they are not in the lines. */
    values?: [string, string][];
    /** The names of the values that cannot change. */
    fixedValues?: string[];
}

export interface Arrow {
    /** The atoms of the boxes at the ends. */
    from: string;
    to: string;
    relation: string;
    label: string;
    color: string;
    isBold: boolean;
    /** Whether the arrow has a head at the end "from" and at the end "to". */
    heads: [boolean, boolean];
}

export interface Graph {
    boxes: Box[];
    edges: Arrow[];
}

/** The graph of a state that the page shows, or the error that comes in its place. */
export interface GraphState {
    title?: string;
    tooltip?: string;
    /** An element for next to the title. */
    details?: HTMLElement;
    graph?: Graph;
    error?: string;
    /** What the trace tells about the values, when they are those of a TLA+ model. */
    traceValues?: TlaTraceValues;
}
