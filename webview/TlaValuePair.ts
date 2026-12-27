import type { TlaTraceValues } from "./TlaTraceValues";
import type { TlaValue } from "./TlaValue";
import { matchedElements } from "./TlaValueChanges";

/** A part of a value with its name, or an element of a set with its key or text as name. */
export interface NamedPair {
    name: string;
    pair: TlaValuePair;
}

/** The values at one place before and after a step. One of them can be absent. */
export class TlaValuePair {
    constructor(readonly before: TlaValue | undefined, readonly after: TlaValue | undefined, private readonly traceValues: TlaTraceValues) {}

    get value(): TlaValue {
        return (this.before?.parts.length ? this.before : undefined) ?? (this.after?.parts.length ? this.after : undefined) ?? this.before ?? this.after!;
    }

    get isChanged(): boolean {
        return this.before?.text !== this.after?.text;
    }

    /** Whether both values can be on one line. */
    get isOnOneLine(): boolean {
        const { before, after, value } = this, nested = this.sides.filter(({ parts }) => parts.length > 0);
        if (nested.length === 0 || before && after && nested.length === 2 && !before.hasKindOf(after))
            return true;
        return this.key === undefined && nested.every(({ isFlat }) => isFlat) && (nested.length === 1 || before?.text === after?.text) && !value.isSimple;
    }

    /** The field that is in the heading of the record. */
    get key(): string | undefined {
        const keys = this.sides.filter(({ parts }) => parts.length > 0).map(side => side.parts.length > 1 ? this.traceValues.keyOf(side) : undefined);
        return keys.every(key => key === keys[0]) ? keys[0] : undefined;
    }

    keyPair(key: string): TlaValuePair {
        return new TlaValuePair(this.before?.field(key), this.after?.field(key), this.traceValues);
    }

    /** The parts that the value has before or after the step, without the key. */
    get parts(): NamedPair[] {
        if (this.value.isSet)
            return this.elements;
        const { key } = this, names = new Set(this.sides.flatMap(({ parts }) => parts.map(([name]) => name)));
        return [...names].filter(name => name !== key).map(name =>
            ({ name, pair: new TlaValuePair(this.before?.part(name), this.after?.part(name), this.traceValues) }));
    }

    private get elements(): NamedPair[] {
        const elementsOf = (set?: TlaValue) => set?.isSet ? set : undefined;
        const elements = matchedElements(elementsOf(this.before), elementsOf(this.after), this.traceValues).map(({ before, after, label }) => {
            const value = (before ?? after)!, key = this.traceValues.keyOf(value);
            return { name: label ?? (key === undefined ? value.text : key + ": " + value.field(key)!.text), pair: new TlaValuePair(before, after, this.traceValues) };
        });
        return elements.sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
    }

    private get sides(): TlaValue[] {
        return [this.before, this.after].flatMap(side => side ?? []);
    }
}
