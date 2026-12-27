import { element, textButton } from "./Elements";
import type { FoldedParts } from "./FoldedParts";
import { TlaValue } from "./TlaValue";
import type { PartChange } from "./TlaValueChanges";

/** The nested parts of the values of a variable or an action. */
export class TlaValueTree {
    /** The name of the variable or action makes its folded parts different from those of others. */
    constructor(private readonly owner: string, private readonly folded: FoldedParts) {}

    /** The values below each other, with the parts of each. */
    ofValues(values: string[]): HTMLElement[] {
        return values.map(text => this.elementOf(new TlaValue(text), text));
    }

    /** The changed parts, each inside the parts that it is a part of. */
    ofChanges(changes: PartChange[], depth = 0): HTMLElement[] {
        const names = [...new Set(changes.map(({ path }) => path[depth]))];
        return names.flatMap(name => {
            const inside = changes.filter(({ path }) => path[depth] === name);
            if (name === undefined)
                return inside.flatMap(change => this.valuesOf(change));
            const label = name.replace(/^[ .]/, ""), [change] = inside;
            if (change.path.length === depth + 1 && !change.hasElements)
                return [element("div", "tla-part", nameSpan(label), ...this.valuesOf(change))];
            return [element("div", "tla-part", nameSpan(label), element("div", "tla-inside", ...this.ofChanges(inside, depth + 1)))];
        });
    }

    private valuesOf({ path, before, after, hasElements }: PartChange): HTMLElement[] {
        if (!hasElements && [...before, ...after].every(value => value.isFlat))
            return [element("span", "", element("span", "old", before[0].text), " \u2192 ", element("b", "", after[0].text))];
        const elementOf = (sign: string, className: string) => (value: TlaValue) =>
            element("div", "tla-change " + className, sign, this.elementOf(value, path.join("") + "\n" + value.text));
        return [...before.map(elementOf("\u2212", "old")), ...after.map(elementOf("+", "new"))];
    }

    // A value without a name, which has its parts below each other.
    private elementOf(value: TlaValue, place: string): HTMLElement {
        return element("div", "tla-value", ...(value.isSimple || value.parts.length === 0 ? [value.text] : this.partsOf(value, place)));
    }

    private partsOf(value: TlaValue, place: string): HTMLElement[] {
        return value.parts.map(([name, part]) => value.isSet ? this.elementOf(part, place + "\n" + name) : this.partOf(name, part, place + "\n" + name));
    }

    private partOf(name: string, value: TlaValue, place: string): HTMLElement {
        if (value.isFlat)
            return element("div", "tla-part", nameSpan(name), value.text);
        const key = this.owner + "\n" + place, isFolded = this.folded.has(key);
        const button = textButton((isFolded ? "\u25b8 " : "\u25be ") + name, isFolded ? "Show the parts" : "Hide the parts", (_, event) => {
            event.stopPropagation();
            this.folded.toggle(key);
        }, "tla-fold");
        return element("div", "tla-part", button, ...(isFolded ? [value.shortText] : [element("div", "tla-inside", ...this.partsOf(value, place))]));
    }
}

function nameSpan(name: string): HTMLElement {
    return element("span", "name", name + ": ");
}
