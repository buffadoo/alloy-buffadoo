import type { Box } from "./Graph";
import { withoutModulePaths } from "./ModelNames";

/** The lines of a box by what they tell. */
export class BoxContent {
    readonly kind: string;
    readonly title: string;
    readonly notes: string[] = [];
    readonly values: Map<string, string>;
    /** The names of the values that cannot change. */
    readonly fixedValues: Set<string>;

    constructor({ atom, lines, titleLine, values, fixedValues }: Box) {
        this.values = new Map(values);
        this.fixedValues = new Set(fixedValues);
        const texts = lines.map(withoutModulePaths);
        this.kind = texts.slice(0, titleLine).join(" ");
        this.title = texts[titleLine] || atom;
        for (const text of texts.slice(titleLine + 1)) {
            const at = text.indexOf(": ");
            if (at > 0)
                this.values.set(text.slice(0, at), text.slice(at + 2));
            else
                this.notes.push(text.replace(/^\((.*)\)$/, "$1"));
        }
    }

    /** The text of the value, or "" when the box does not have it. */
    valueOf(name: string): string {
        return this.values.get(name) ?? "";
    }
}
