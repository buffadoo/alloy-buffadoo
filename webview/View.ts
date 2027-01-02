// What the server sends about the instance that the page shows, as
// InstanceView::view of alloy-cpp describes it.
import type { Graph } from "./Graph";
import type { DrawCommand } from "./JavaDrawing";
import type { TraceVariable } from "./LastingValues";

/** A button of the toolbar or an item of the Instance menu. */
export interface ActionItem {
    name: string;
    text: string;
    visible: boolean;
    enabled: boolean;
}

export interface WindowItem {
    file: string;
    text: string;
    on: boolean;
}

/** The atom choices of a projected type. */
export interface TypePanel {
    type: string;
    items: string[];
    selected: number;
    /** Whether there is an atom before and after the selected one. */
    left: boolean;
    right: boolean;
}

/** The choices of the projection menu. A choice that the instance does not have is null. */
export interface Projection {
    text: string;
    items: { name: string, on: boolean }[];
    /** The ordered sigs whose atoms are shown as the states of a trace, or can be. */
    orderedSigs?: { name: string, on: boolean }[];
    changesOnly: boolean | null;
    predicateChangesOnly: boolean | null;
    showsSigs: boolean | null;
    lightColors: boolean;
}

export interface Drawing {
    width: number;
    height: number;
    commands: DrawCommand[];
    graph?: Graph;
    error?: undefined;
}

/** The graph of a pane, or the error that Java shows instead. */
export type PaneDrawing = Drawing | { error: string, graph?: undefined };

export interface StateVariable extends TraceVariable {
    /** The sig of the atom. */
    sig: string;
    /** Whether the predicates of the step are about the variable. */
    isInFocus: boolean;
}

export interface Trace {
    states: StateVariable[][];
    /** The predicates that are true for the step from each state, and those of them that tell least about it. */
    predicates: string[][];
    usualPredicates?: string[][];
    /** For each of the predicates, the text that a comment such as "// step: The user turns the lamp on." gives its steps, or "". */
    stepTexts?: string[][];
    /** The ordered sig whose atoms are the states, or null for a trace of Alloy. */
    order?: string | null;
    /** The state to which the trace goes back after the last one. */
    loop: number;
    /** Whether the trace ends after the last state, as a counterexample of a TLA+ model can. */
    hasEnd?: boolean;
    /** Whether the trace is of a TLA+ model. The predicates are the actions of its steps then. */
    isTla?: boolean;
    /** The states before and after the shown step. */
    before: number;
    after: number;
}

export interface TextPane {
    text: string;
    wrap: boolean;
    /** The ranges to highlight, in UTF-16 offsets as JavaScript strings count them. */
    highlights: [number, number][];
}

export interface TreeRow {
    node: number;
    depth: number;
    leaf: boolean;
    expanded: boolean;
    text: string;
}

interface ThemeText {
    kind: "label" | "text";
    text: string;
    enabled: boolean;
}

export interface ThemeCombo {
    kind: "combo";
    enabled: boolean;
    items: string[];
    /** The place of the selected item, or -1 for Java's null item. */
    selected: number;
    icon: string;
    iconColor: string;
}

export interface ThemeCheckbox {
    kind: "checkbox";
    text: string;
    enabled: boolean;
    /**
     * The state of OurCheckbox: ON and OFF, ALL_ON and ALL_OFF when the element
     * has its own value, INH_ON and INH_OFF when it inherits it.
     */
    state: string;
}

export interface ThemeSpinner {
    kind: "spinner";
    enabled: boolean;
    value: number;
}

export type ThemeControl = ThemeText | ThemeCombo | ThemeCheckbox | ThemeSpinner;

export interface ThemePanelContent {
    rows: { depth: number, text: string }[];
    selected: number;
    options: ThemeControl[][];
}

export interface EvaluatorContent {
    paragraphs: { indent: number, runs: { style: string, text: string }[] }[];
    input: string;
    inputChanges: number;
}

export type ViewMode = "viz" | "txt" | "table" | "tree" | "sequence";

/** Something that has a card in the Sequence view, such as an atom or a variable. */
export interface SequenceThing {
    name: string;
    /** What it belongs to, such as the module of a variable, or "". */
    group: string;
    color: string | null;
    /** Whether it has no values and is only here because a step names it. */
    isOnlyNamed: boolean;
    /** The TLA+ text of an element that is an argument of function variables, or "". */
    argument: string;
}

export interface SequenceBox {
    /** The name is "" when the box is that of one variable. */
    rows: { name: string, value: string, isFixed?: boolean }[];
    /** The thing in which it is drawn, with the variable that has it, or "" when the thing is that variable. */
    holder: { thing: number, variable: string } | null;
}

/** An arrow between the numbers of two things. */
export interface SequenceArrow {
    from: number;
    to: number;
}

/** What the Sequence view shows of a trace. */
export interface Sequence {
    things: SequenceThing[];
    /** For each state, the box of each thing. */
    states: SequenceBox[][];
    /** For the step from each state, its arrows between the numbers of two things. */
    steps: SequenceArrow[][];
    /** The cards with the containment that the file beside the model defines. */
    picture: WrittenPicture;
}

/** The cards of a trace with the containment that the file beside its model defines. The things are those of the sequence, and then places without other values. */
export interface WrittenPicture {
    things: SequenceThing[];
    states: SequenceBox[][];
    containments: Containment[];
}

/** A sentence that the .view file can have, such as "Room contains Guest (inside)", with the names of the things that it is about. */
export interface Containment {
    sentence: string;
    parts: string[];
    wholes: string[];
}

export interface View {
    id: number;
    mode: ViewMode;
    toolbar: ActionItem[];
    instanceMenu: ActionItem[];
    windowMenu: WindowItem[];
    projection: Projection;
    typePanels: TypePanel[];
    panes: PaneDrawing[];
    textPanes: TextPane[];
    tree: TreeRow[] | null;
    /** Which panel is open: 1 for the theme and 2 for the evaluator. */
    settingsOpen: number;
    evaluator: EvaluatorContent | null;
    themeFile: string;
    themeChangedStates: number;
    themePanel: ThemePanelContent | null;
    trace: { height: number, commands: DrawCommand[] } | null;
    variables: Trace | null;
    /** Null in the other views. */
    sequence: Sequence | null;
}
