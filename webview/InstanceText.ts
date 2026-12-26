import { BoxContent } from "./BoxContent";
import type { Box, Graph } from "./Graph";
import type { Relation } from "./InstanceStates";
import { isStill, namedPredicates, stepTexts } from "./TraceSteps";
import type { Trace } from "./View";

function setText(tuples: string[]): string {
    return "{" + tuples.join(", ") + "}";
}

function changeLines(before: Relation[], after: Relation[]): string[] {
    const old = new Map(before.map(({ name, tuples }) => [name, tuples])), now = new Map(after.map(({ name, tuples }) => [name, tuples]));
    return [...new Set([...old.keys(), ...now.keys()])].flatMap(name => {
        const [from, to] = [old.get(name) ?? [], now.get(name) ?? []];
        const removed = from.filter(tuple => !to.includes(tuple)), added = to.filter(tuple => !from.includes(tuple));
        return removed.length + added.length === 0 ? [] : [name + ": " +
            [...(removed.length > 0 ? ["removed " + setText(removed)] : []), ...(added.length > 0 ? ["added " + setText(added)] : [])].join(", ")];
    });
}

function stepText(trace: Trace, before: number): string {
    const { names } = namedPredicates(trace, before);
    return [...stepTexts(trace, before, names), ...names].join(", ") || (trace.isTla ? "no action describes this step" : "no predicate describes this step");
}

/** The variables of a TLA+ model in each state. The file of its instance also has a sig for each value. */
function variablesOf(trace: Trace): Relation[][] {
    return trace.states.map(state => state.map(({ name, values }) => ({ name, tuples: values })));
}

/** A variable of a TLA+ model has one value, which is a set only when it has more tuples or is written as {}. */
function valueText(tuples: string[], trace: Trace | null): string {
    return trace?.isTla && tuples.length === 1 ? tuples[0] : setText(tuples);
}

function textAfter(trace: Trace, last: number): string {
    if (trace.hasEnd)
        return "The trace ends after state " + last + ".";
    return isStill(trace, last) ? "Nothing changes after state " + last + "." :
        "After state " + last + " the trace goes back to state " + trace.loop + ": " + stepText(trace, last);
}

function firstStateText(state: Relation[], trace: Trace | null): string {
    return (trace ? "State 0\n" : "") + state.map(({ name, tuples }) => name + " = " + valueText(tuples, trace)).join("\n");
}

/** The first state in full, and of each later state what its step changes. */
export function statesText(relations: Relation[][], trace: Trace | null): string {
    const states = trace?.isTla ? variablesOf(trace) : relations;
    const last = states.length - 1, parts = [firstStateText(states[0], trace)];
    for (let state = 1; state <= last; state++) {
        const step = trace && trace.states.length > state ? "Step " + state + " to state " + state + ": " + stepText(trace, state - 1) :
            "State " + state, changes = changeLines(states[state - 1], states[state]);
        parts.push([step, ...(changes.length > 0 ? changes : ["Nothing changes."])].join("\n"));
    }
    if (trace)
        parts.push(textAfter(trace, last));
    return parts.join("\n\n");
}

function mermaidText(text: string): string {
    return text.replace(/[&"<>#]/g, character => "#" + character.charCodeAt(0) + ";");
}

/** A graph in the language of Mermaid, for a place that takes only text. */
export function mermaidOf({ boxes, edges }: Graph): string {
    const names = new Map<string, string>(), lines = ["flowchart TD"];
    const addBox = (box: Box) => {
        const { title, kind, notes, values } = new BoxContent(box), name = "n" + names.size;
        names.set(box.atom, name);
        const texts = [title, kind, ...notes, ...[...values].map(([field, value]) => field + ": " + value)].filter(text => text);
        lines.push("  " + name + '["' + texts.map(mermaidText).join("<br/>") + '"]');
        for (const part of box.parts) {
            addBox(part);
            lines.push("  " + name + " -.->|contains| " + names.get(part.atom));
        }
    };
    boxes.forEach(addBox);
    for (const { from, to, label, relation, heads: [atFrom, atTo] } of edges) {
        const [start, end] = atFrom && !atTo ? [to, from] : [from, to];
        lines.push("  " + names.get(start) + (atFrom && atTo ? " <-->" : " -->") + '|"' + mermaidText(label || relation) + '"| ' + names.get(end));
    }
    return lines.join("\n");
}
