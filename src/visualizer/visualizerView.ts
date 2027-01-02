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
    /** Null when the model has no view file. */
    viewFile?: ViewFileProblems | null;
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

/** The path of a view file and its lines that change nothing. */
export interface ViewFileProblems {
    file: string;
    problems: { line: number, text: string }[];
}

/** What a drag in the Sequence view changes: a sentence becomes active, or the sentences that put the part in the whole become comments. */
export type ViewFileChange = { sentence: string } | { part: string, whole: string };

/** A change of a line, with its number from 1. A new text comes after the line, and another one replaces it. */
export interface LineEdit {
    line: number;
    isNew: boolean;
    text: string;
}

/** The parameter of the server's VizAction. */
export interface VisualizerAction {
    id: number;
    action: string;
    [option: string]: unknown;
}
