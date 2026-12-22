/** The parts of the server's alloy/showViz that the extension itself uses. */
export interface VisualizerView {
    id: number;
    file: string;
    themeFile: string;
    mode: string;
    projection: {
        showsSigs?: boolean | null;
        predicateChangesOnly?: boolean | null;
        changesOnly?: boolean | null;
        lightColors?: boolean;
    };
}

/** The parameter of the server's VizAction. */
export interface VisualizerAction {
    id: number;
    action: string;
    [option: string]: unknown;
}
