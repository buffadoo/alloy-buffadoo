import { element, textButton } from "./Elements";
import type { FoldedParts } from "./FoldedParts";
import type { TlaTraceValues } from "./TlaTraceValues";
import { TlaValue } from "./TlaValue";
import type { PartChange, VariableChange } from "./TlaValueChanges";
import { TlaValuePair } from "./TlaValuePair";

/** The nested parts of the values of a variable or an action. */
export class TlaValueTree {
    /** The name of the variable or action makes its folded parts different from those of others. */
    constructor(private readonly owner: string, private readonly folded: FoldedParts, private readonly traceValues: TlaTraceValues,
                private readonly isAfter = false) {}

    /** The values below each other, with the parts of each. */
    ofValues(values: string[], foldsUnchanged = false): HTMLElement[] {
        return values.map(text => this.valueOf(new TlaValue(text), "", foldsUnchanged));
    }

    /** One of the two values of a step, with the same rows for both and a mark at each value that the step changes. Of a set it has the changed and the shown elements. */
    ofChangedValue({ before, after, isSet }: VariableChange, shown: string[]): HTMLElement[] {
        const pair = new TlaValuePair(before, after, this.traceValues);
        if (!isSet)
            return [this.elementOf(pair, "", true)];
        return pair.parts.filter(({ pair: { before, after } }) => before?.text !== after?.text || shown.includes(before!.text))
            .map(({ name, pair }) => this.elementOf(pair, "\n" + name, true));
    }

    /** The changed parts, each inside the parts that it is a part of. */
    ofChanges(changes: PartChange[], depth = 0): HTMLElement[] {
        const labels = [...new Set(changes.map(({ path }) => path[depth]))];
        return labels.flatMap(label => {
            const inside = changes.filter(({ path }) => path[depth] === label), [change] = inside;
            if (label === undefined)
                return inside.flatMap(each => this.changedValues(each));
            if (change.path.length === depth + 1 && !change.hasElements)
                return [element("div", "tla-part", nameSpan(label), ...this.changedValues(change))];
            return [element("div", "tla-part", nameSpan(label), element("div", "tla-inside", ...this.ofChanges(inside, depth + 1)))];
        });
    }

    private changedValues({ path, before, after, hasElements }: PartChange): HTMLElement[] {
        if (!hasElements && [...before, ...after].every(value => value.isFlat))
            return [element("span", "", element("span", "old", before[0].text), " \u2192 ", element("b", "", after[0].text))];
        const elementOf = (sign: string, className: string) => (value: TlaValue) =>
            element("div", "tla-change " + className, sign, this.valueOf(value, path.join("\n"), false));
        return [...before.map(elementOf("\u2212", "old")), ...after.map(elementOf("+", "new"))];
    }

    private valueOf(value: TlaValue, place: string, foldsUnchanged: boolean): HTMLElement {
        return this.elementOf(new TlaValuePair(value, value, this.traceValues), place + "\n" + value.text, foldsUnchanged);
    }

    // A value without a name. A record with a key has it as heading, and any other value has its parts below each other.
    private elementOf(pair: TlaValuePair, place: string, foldsUnchanged: boolean): HTMLElement {
        if (pair.value.parts.length === 0)
            return this.row(place, "tla-value", this.textOf(pair));
        if (pair.key === undefined)
            return this.row(place, "tla-value", ...this.partsOf(pair, place, foldsUnchanged));
        return this.row(place, "tla-value", ...this.foldable("", pair, place, foldsUnchanged));
    }

    private partsOf(pair: TlaValuePair, place: string, foldsUnchanged: boolean): HTMLElement[] {
        const isSet = pair.value.isSet;
        return pair.parts.map(({ name, pair }) => isSet ? this.elementOf(pair, place + "\n" + name, foldsUnchanged) : this.partOf(name, pair, place + "\n" + name, foldsUnchanged));
    }

    private partOf(name: string, pair: TlaValuePair, place: string, foldsUnchanged: boolean): HTMLElement {
        if (pair.isOnOneLine)
            return this.row(place, "tla-part", nameSpan(name), this.textOf(pair));
        return this.row(place, "tla-part", ...this.foldable(name, pair, place, foldsUnchanged));
    }

    private foldable(name: string, pair: TlaValuePair, place: string, foldsUnchanged: boolean): (HTMLElement | string)[] {
        const id = this.owner + "\n" + place, { key } = pair, keyPair = key === undefined ? undefined : pair.keyPair(key);
        const isFolded = this.folded.isFolded(id, foldsUnchanged && !pair.isChanged && !keyPair?.isChanged);
        const label = [name, key].filter(part => part).join(", ") + (keyPair ? ": " : ""), value = this.sideOf(pair);
        const button = textButton((isFolded ? "\u25b8\u00a0" : "\u25be\u00a0") + label, isFolded ? "Show the parts" : "Hide the parts", (_, event) => {
            event.stopPropagation();
            this.folded.setFolded(id, !isFolded);
        }, "tla-fold");
        const heading = [button, ...(keyPair ? [this.textOf(keyPair)] : []), ...(value?.parts.length === 0 ? [" ", this.textOf(pair)] : [])];
        if (isFolded)
            return [...heading, " " + (keyPair ? "\u2026" : value?.shortText ?? "\u2013")];
        return [...heading, element("div", "tla-inside", ...this.partsOf(pair, place, foldsUnchanged))];
    }

    private sideOf({ before, after }: TlaValuePair): TlaValue | undefined {
        return this.isAfter ? after : before;
    }

    private textOf(pair: TlaValuePair): HTMLElement {
        return element("span", pair.isChanged ? "changed-value" : "", this.sideOf(pair)?.text ?? "\u2013");
    }

    private row(place: string, className: string, ...children: (HTMLElement | string)[]): HTMLElement {
        const row = element("div", className, ...children);
        row.dataset.row = this.owner + "\n" + place;
        return row;
    }
}

function nameSpan(name: string): HTMLElement {
    return element("span", "name", name + ": ");
}
