import type { GraphPane } from "./GraphPane";
import { tableNames } from "./ModelNames";
import type { StateVariable } from "./View";

export interface ValueChange {
    before: string;
    after: string;
}

/** What the table of a step tells of an atom. */
export interface StepChange {
    kind: "" | "new" | "gone" | "changed";
    /** The sets that the atom gets into or leaves. */
    sets: Map<string, "added" | "removed">;
    /** The fields of the atom that change, by name. */
    fields: Map<string, StateVariable>;
}

const noChange: StepChange = { kind: "", sets: new Map(), fields: new Map() };

// The value of a line as the server writes a change, or undefined.
function writtenChange(value: string): ValueChange | undefined {
    const at = value.indexOf(" \u2192 ");
    return at < 0 ? undefined : { before: value.slice(0, at), after: value.slice(at + 3) };
}

// The values that differ, by name. Without values before, only those that the
// server writes as a change.
function changedValues(before: Map<string, string> | undefined, after: Map<string, string>): Map<string, ValueChange> {
    const changes = [...after].map(([name, value]): [string, ValueChange] =>
        [name, writtenChange(value) ?? { before: before?.get(name) ?? value, after: value }]);
    return new Map(changes.filter(([, change]) => change.before !== change.after));
}

/** What a step changes of the atoms in the graphs. */
export class AtomChanges {
    private readonly values: Map<string, Map<string, ValueChange>>;

    /** The changes of the step have the names of the atoms in the table. */
    constructor(private readonly steps: Map<string, StepChange>, [first, second]: GraphPane[]) {
        this.values = new Map([...second?.boxes ?? []].map(([atom, { content }]) =>
            [atom, changedValues(first.boxes.get(atom)?.content.values, content.values)]));
    }

    stepOf(atom: string): StepChange {
        return tableNames(atom).map(name => this.steps.get(name)).find(change => change) ?? noChange;
    }

    /** The changed fields without a value in the graph, because the step only removes elements and the graph has only what changed. */
    emptiedFieldsOf(atom: string, values: Map<string, string>): string[] {
        return [...this.stepOf(atom).fields.keys()].filter(name => !values.has(name));
    }

    /** The values of the atom that differ between the two states, by name. */
    valuesOf(atom: string): Map<string, ValueChange> {
        return this.values.get(atom) ?? new Map();
    }
}
