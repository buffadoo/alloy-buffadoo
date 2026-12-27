/** The parts of values that the user folded or opened. */
export class FoldedParts {
    private readonly chosen = new Map<string, boolean>();

    constructor(private readonly onChange: () => void) {}

    /** Whether the part is folded, which is the given value until the user clicks it. */
    isFolded(part: string, atStart: boolean): boolean {
        return this.chosen.get(part) ?? atStart;
    }

    setFolded(part: string, isFolded: boolean): void {
        this.chosen.set(part, isFolded);
        this.onChange();
    }
}
