/** The parts of values that the user folded in the cards. */
export interface FoldedParts {
    has(part: string): boolean;
    toggle(part: string): void;
}

/** What the cards of all panes have in common. */
export interface CardActions {
    /** The atoms of which all values are shown. */
    readonly opened: ReadonlySet<string>;
    readonly foldedParts: FoldedParts;
    toggleValues(atom: string): void;
    highlight(atom: string | null): void;
}
