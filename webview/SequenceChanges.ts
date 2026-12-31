import type { TlaTraceValues } from "./TlaTraceValues";
import { TlaValue } from "./TlaValue";
import { changedParts, type PartChange } from "./TlaValueChanges";
import type { SequenceBox } from "./View";

/** What steps change in the boxes of the things, as texts. */
export class SequenceChanges {
    /** The values of an Alloy trace are sets of atoms, and have no trace values. */
    constructor(private readonly traceValues: TlaTraceValues | undefined) {}

    /** The changes between two boxes, one text for each changed part of a value. */
    textsOf(before: SequenceBox, after: SequenceBox): string[] {
        const valueIn = ({ rows }: SequenceBox, name: string) => rows.find(row => row.name === name)?.value;
        const names = [...new Set([...before.rows, ...after.rows].map(({ name }) => name))];
        return names.flatMap(name => this.changesOf(valueIn(before, name), valueIn(after, name)).map(change => {
            const place = [name, ...change.path].filter(part => part !== "").join(".");
            return (place ? place + ": " : "") + textOfChange(change);
        }));
    }

    private changesOf(before: string | undefined, after: string | undefined): PartChange[] {
        if (this.traceValues && before !== undefined && after !== undefined)
            return changedParts(new TlaValue(before), new TlaValue(after), this.traceValues);
        const [old, now] = [before, after].map(text => text === undefined || text === "none" ? [] : text.split(", "));
        const hasElements = old.length > 1 || now.length > 1, valuesOf = (atoms: string[], others: string[]) =>
            atoms.filter(atom => !others.includes(atom)).map(atom => new TlaValue(atom));
        return before === after ? [] : [{ path: [], before: valuesOf(old, now), after: valuesOf(now, old), hasElements }];
    }
}

function textOfChange({ before, after, hasElements }: PartChange): string {
    const textsOf = (values: TlaValue[]) => values.map(({ shortText }) => shortText);
    if (hasElements)
        return [...textsOf(after).map(text => "+ " + text), ...textsOf(before).map(text => "− " + text)].join(", ");
    return `${textsOf(before).join(", ") || "none"} → ${textsOf(after).join(", ") || "none"}`;
}
