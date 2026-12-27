/** The parts of values that the user folded. */
export class FoldedParts {
    private readonly names = new Set<string>();

    constructor(private readonly onChange: () => void) {}

    has(name: string): boolean {
        return this.names.has(name);
    }

    toggle(name: string): void {
        if (!this.names.delete(name))
            this.names.add(name);
        this.onChange();
    }
}
