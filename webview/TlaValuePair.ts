import type { TlaStepValues } from "./TlaStepValues";
import type { TlaValue } from "./TlaValue";
import { matchedElements } from "./TlaValueChanges";

/** A part of a value with its name, or an element of a set with its key or text as name. */
export interface NamedPair {
    name: string;
    pair: TlaValuePair;
}

/** The values at one place before and after a step. One of them can be absent. */
export class TlaValuePair {
    /** The others are the values that the same part of a moved record has in the state where this place has no value. */
    constructor(readonly before: TlaValue | undefined, readonly after: TlaValue | undefined,
                private readonly step: TlaStepValues, private readonly others: TlaValue[] = []) {}

    get value(): TlaValue {
        return (this.before?.parts.length ? this.before : undefined) ?? (this.after?.parts.length ? this.after : undefined) ?? this.before ?? this.after!;
    }

    /** Whether the step changes the value. A part of a record that only moves is not changed. */
    get isChanged(): boolean {
        return this.before?.text !== this.after?.text && !(this.isAbsentOnce && this.others.some(({ text }) => text === this.value.text));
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
        const keys = this.sides.filter(({ parts }) => parts.length > 0).map(side => side.parts.length > 1 ? this.step.traceValues.keyOf(side) : undefined);
        return keys.every(key => key === keys[0]) ? keys[0] : undefined;
    }

    /** The value of a field, which the step changes also when the record moves. */
    keyPair(key: string): TlaValuePair {
        return new TlaValuePair(this.before?.field(key), this.after?.field(key), this.step);
    }

    /** The parts that the value has before or after the step, without the key. */
    get parts(): NamedPair[] {
        if (this.value.isSet)
            return this.elements;
        const { key } = this, names = new Set(this.sides.flatMap(({ parts }) => parts.map(([name]) => name)));
        return [...names].filter(name => name !== key).map(name =>
            ({ name, pair: this.inside(this.before?.part(name), this.after?.part(name), this.others.flatMap(other => other.part(name) ?? [])) }));
    }

    private get elements(): NamedPair[] {
        const elementsOf = (set?: TlaValue) => set?.isSet ? set : undefined, others = this.others.flatMap(({ parts }) => parts.map(([, part]) => part));
        const elements = matchedElements(elementsOf(this.before), elementsOf(this.after), this.step.traceValues).map(({ before, after, label }) => {
            const value = (before ?? after)!, key = this.step.traceValues.keyOf(value);
            const same = others.filter(other => other.text === value.text || key !== undefined && other.field(key)?.text === value.field(key)?.text);
            return { name: label ?? (key === undefined ? value.text : key + ": " + value.field(key)!.text), pair: this.inside(before, after, same) };
        });
        return elements.sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
    }

    // Inside a moved record, only the parts of that record are compared, and not equal parts of other records.
    private inside(before: TlaValue | undefined, after: TlaValue | undefined, others: TlaValue[]): TlaValuePair {
        if (before && after)
            return new TlaValuePair(before, after, this.step);
        return new TlaValuePair(before, after, this.step, this.others.length > 0 ? others : this.step.recordsLike((before ?? after)!, before !== undefined));
    }

    private get isAbsentOnce(): boolean {
        return !this.before || !this.after;
    }

    private get sides(): TlaValue[] {
        return [this.before, this.after].flatMap(side => side ?? []);
    }
}
