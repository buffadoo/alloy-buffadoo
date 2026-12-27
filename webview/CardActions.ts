import type { FoldedParts } from "./FoldedParts";

/** What the cards of all panes have in common. */
export interface CardActions {
    /** The atoms of which all values are shown. */
    readonly opened: ReadonlySet<string>;
    readonly foldedParts: FoldedParts;
    toggleValues(atom: string): void;
    highlight(atom: string | null): void;
}
