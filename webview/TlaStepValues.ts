import type { TlaTraceValues } from "./TlaTraceValues";
import type { TlaValue } from "./TlaValue";

/** The values in the states before and after a step. */
export class TlaStepValues {
    constructor(readonly traceValues: TlaTraceValues, private readonly before?: number, private readonly after?: number) {}

    /** The records in a state, at any place, that have the key of the record. */
    recordsLike(record: TlaValue, isAfter: boolean): TlaValue[] {
        const state = isAfter ? this.after : this.before;
        return state === undefined ? [] : this.traceValues.recordsLike(record, state);
    }
}
