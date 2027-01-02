/** The parts of the server's alloy/showViz that the extension itself uses. */
export interface VisualizerView {
    id: number;
    file: string;
    /** The file of the model of the instance. */
    model: string;
    themeFile: string;
    mode: string;
    /** The trace, with the number of the state before the shown step. */
    variables?: { before: number } | null;
    sequence?: { picture?: PlaceFileView | null } | null;
    projection: {
        showsSigs?: boolean | null;
        predicateChangesOnly?: boolean | null;
        changesOnly?: boolean | null;
        lightColors?: boolean;
    };
}

/** What the server tells about the place file of the model. */
export interface PlaceFileView {
    file: string;
    problems: { line: number, text: string }[];
}

/** The parameter of the server's VizAction. */
export interface VisualizerAction {
    id: number;
    action: string;
    [option: string]: unknown;
}
