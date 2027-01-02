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
    sequence?: { picture: ViewFileProblems } | null;
    projection: {
        showsSigs?: boolean | null;
        predicateChangesOnly?: boolean | null;
        changesOnly?: boolean | null;
        lightColors?: boolean;
    };
}

/** A view file and the text that the server derives for it. */
export interface DerivedViewFile {
    file: string;
    text: string;
}

/** What the server tells about the view file of the model. The file is null when there is none. */
export interface ViewFileProblems {
    file: string | null;
    problems: { line: number, text: string }[];
}

/** The parameter of the server's VizAction. */
export interface VisualizerAction {
    id: number;
    action: string;
    [option: string]: unknown;
}
