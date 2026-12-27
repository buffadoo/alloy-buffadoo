import type { TraceVariable } from "./LastingValues";
import { TlaValue } from "./TlaValue";

type VariableValues = Pick<TraceVariable, "name" | "values">;

/** What all states of a trace tell about the values in it. */
export class TlaTraceValues {
    private static readonly ofTraces = new WeakMap<object, TlaTraceValues>();
    private readonly sets = new Set<string>();
    /** For the names of the fields of a record, the fields that can tell the elements of a set apart. */
    private readonly keys = new Map<string, string[]>();
    private readonly notedTexts = new Set<string>();

    /** For each state, the records with the same key. */
    private readonly records = new Map<number, Map<string, TlaValue[]>>();

    constructor(private readonly states: VariableValues[][]) {
        for (const { name, values } of states.flat()) {
            if (values.length !== 1 || values[0] === "{}")
                this.sets.add(name);
            this.noteSets(valueOf(values));
        }
    }

    static of(trace: { states: VariableValues[][] }): TlaTraceValues {
        const known = this.ofTraces.get(trace) ?? new TlaTraceValues(trace.states);
        this.ofTraces.set(trace, known);
        return known;
    }

    /** Whether the variable is a set in some state. The trace writes a set with one element as that element. */
    isSet(variable: string): boolean {
        return this.sets.has(variable);
    }

    /** The field with another simple value in each element of all sets of such records, if a set has two of them. */
    keyOf(record: TlaValue): string | undefined {
        return this.keys.get(shapeOf(record))?.[0];
    }

    /** The records in the state, at any place, that have the key of the record. A record without a key has none. */
    recordsLike(record: TlaValue, state: number): TlaValue[] {
        const known = this.records.get(state) ?? this.recordsIn(this.states[state] ?? []);
        this.records.set(state, known);
        return known.get(this.identityOf(record) ?? "") ?? [];
    }

    private recordsIn(variables: VariableValues[]): Map<string, TlaValue[]> {
        const records = new Map<string, TlaValue[]>();
        const note = (value: TlaValue): void => {
            const identity = this.identityOf(value);
            if (identity)
                records.set(identity, [...records.get(identity) ?? [], value]);
            value.parts.forEach(([, part]) => note(part));
        };
        variables.forEach(({ values }) => note(valueOf(values)));
        return records;
    }

    private identityOf(record: TlaValue): string | undefined {
        const key = this.keyOf(record);
        return key === undefined ? undefined : shapeOf(record) + "\n" + record.field(key)!.text;
    }

    private noteSets(value: TlaValue): void {
        if (value.isSimple || this.notedTexts.has(value.text))
            return;
        this.notedTexts.add(value.text);
        const elements = value.parts.map(([, part]) => part), shape = elements.length > 0 ? shapeOf(elements[0]) : "";
        if (value.isSet && elements.length > 1 && shape && elements.every(element => shapeOf(element) === shape)) {
            const fields = this.keys.get(shape) ?? elements[0].parts.map(([field]) => field);
            this.keys.set(shape, fields.filter(field => isDistinct(elements.map(element => element.field(field)!))));
        }
        elements.forEach(element => this.noteSets(element));
    }
}

function valueOf(values: string[]): TlaValue {
    return values.length !== 1 ? TlaValue.ofSet(values) : new TlaValue(values[0]);
}

function shapeOf(value: TlaValue): string {
    return value.isRecord ? value.parts.map(([field]) => field).join(", ") : "";
}

function isDistinct(values: TlaValue[]): boolean {
    return values.every(value => value.isSimple) && new Set(values.map(({ text }) => text)).size === values.length;
}
