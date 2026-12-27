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

    constructor(states: VariableValues[][]) {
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
