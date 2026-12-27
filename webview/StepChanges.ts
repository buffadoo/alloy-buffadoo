import type { StepChange } from "./AtomChanges";
import { isAtomNamedAfter } from "./LastingValues";
import type { ShownInstance } from "./ShownInstance";
import { isChanged } from "./TraceSteps";
import type { OpenedParts } from "./VariableTree";
import type { StateVariable, Trace } from "./View";

/** A trace with at most this many variables is shown open. */
export const smallTrace = 12;

type AtomKind = "new" | "gone" | "changed";

/** What a step changes. */
interface StepParts {
    changed: StateVariable[];
    /** The changes that are shown open, and the others. */
    open: StateVariable[];
    others: StateVariable[];
    /** The path of the others in the opened parts, and whether the user has opened them. */
    path: string;
    isOpen: boolean;
}

// Tells of an atom whether it is new, gone or only changed. An atom that is
// added to the sig that it is named after is new, and any other atom was
// there already and gets into a set.
export function kindsOfAtoms(changed: StateVariable[]): (atom: string) => AtomKind {
    const atomsOf = (part: "added" | "removed") =>
        new Set(changed.filter(v => v.isSig).flatMap(v => v[part].filter(atom => isAtomNamedAfter(atom, v.name))));
    const isNew = atomsOf("added"), isGone = atomsOf("removed");
    return atom => isNew.has(atom) ? "new" : isGone.has(atom) ? "gone" : "changed";
}

/** The changes of the steps, as far as the page shows them. */
export class StepChanges {
    constructor(private readonly instance: ShownInstance, private readonly openedParts: OpenedParts) {}

    partsOf(trace: Trace, state: number): StepParts {
        const changed = (trace.states[state] ?? []).filter(isChanged), open = this.openChanges(changed), path = "others" + state;
        return { changed, open, others: changed.filter(v => !open.includes(v)), path, isOpen: this.openedParts.get(path) ?? false };
    }

    // The changes of the selected step that the table shows, by atom, for the graphs.
    forGraphs(trace: Trace | null): Map<string, StepChange> {
        const changes = new Map<string, StepChange>();
        if (!trace || trace.after === trace.before)
            return changes;
        const { changed, open, isOpen } = this.partsOf(trace, trace.before + 1), kindOf = kindsOfAtoms(changed);
        const changeOf = (atom: string) => {
            const change = changes.get(atom) ?? { kind: kindOf(atom), sets: new Map(), fields: new Map() };
            changes.set(atom, change);
            return change;
        };
        for (const variable of isOpen ? changed : open)
            if (variable.isSig)
                for (const part of ["added", "removed"] as const)
                    variable[part].forEach(atom => changeOf(atom).sets.set(variable.name, part));
            else
                changeOf(variable.atom).fields.set(variable.field, variable);
        return changes;
    }

    // The changes that are shown open: those that the predicates of the step
    // are about or, when there are none, all if they are few.
    private openChanges(changed: StateVariable[]): StateVariable[] {
        const inFocus = changed.filter(v => v.isInFocus);
        const isLimited = this.instance.view?.projection.predicateChangesOnly;
        return !isLimited || (inFocus.length === 0 && changed.length <= smallTrace) ? changed : inFocus;
    }
}
