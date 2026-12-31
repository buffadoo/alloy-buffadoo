import type { Box } from "./Graph";
import { withoutModulePaths } from "./ModelNames";

/** The lines of a box by what they tell. */
export class BoxContent {
    readonly kind: string;
    readonly title: string;
    readonly notes: string[] = [];
    readonly values: Map<string, string>;

    constructor({ atom, lines, titleLine, values }: Box) {
        this.values = new Map(values);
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
}
