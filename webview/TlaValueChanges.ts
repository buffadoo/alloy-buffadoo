import type { TraceVariable } from "./LastingValues";
import type { TlaTraceValues } from "./TlaTraceValues";
import { TlaValue } from "./TlaValue";

/** A part of a value that a step changes. A set or sequence has the elements that it lost and got. */
export interface PartChange {
    /** The names of the parts around it, as the page shows them. */
    path: string[];
    before: TlaValue[];
    after: TlaValue[];
    hasElements: boolean;
    /** In a sequence, the number of the first element that it lost or got. */
    firstNumber?: number;
}

/** The values of a variable before and after a step, and the parts that the step changes. */
export interface VariableChange {
    before: TlaValue;
    after: TlaValue;
    isSet: boolean;
    changes: PartChange[];
}

/** What the step to the state of the variable changes. */
export function changeByStep({ name, values, added, removed }: Pick<TraceVariable, "name" | "values" | "added" | "removed">, traceValues: TlaTraceValues): VariableChange {
    return changeOfVariable([...values.filter(value => !added.includes(value)), ...removed], values, traceValues, traceValues.isSet(name));
}

/** The change of a variable. The trace has the elements of a set, and any other value as the only one. */
export function changeOfVariable(oldValues: string[], values: string[], traceValues: TlaTraceValues, isKnownSet = false): VariableChange {
    const isSet = isKnownSet || oldValues.length !== 1 || values.length !== 1 || [...oldValues, ...values].includes("{}");
    const valueOf = (list: string[]) => isSet ? TlaValue.ofSet(list.filter(value => value !== "{}")) : new TlaValue(list[0]);
    const before = valueOf(oldValues), after = valueOf(values);
    return { before, after, isSet, changes: changedParts(before, after, traceValues) };
}

/** The parts that differ between the values, as deep as both have the same parts. */
export function changedParts(before: TlaValue, after: TlaValue, traceValues: TlaTraceValues, path: string[] = []): PartChange[] {
    if (before.text === after.text)
        return [];
    if (before.isSet && after.isSet)
        return changesOfSet(before, after, traceValues, path);
    if (before.hasPartsOf(after))
        return before.parts.flatMap(([name, value], i) => changedParts(value, after.parts[i][1], traceValues, [...path, name]));
    if (before.isSequence && after.isSequence)
        return [changeOfLength(before, after, path)];
    return [{ path, before: [before], after: [after], hasElements: false }];
}

/** An element of a set before and after a step, or only in one of the two. The label has the key that both have. */
interface MatchedElement {
    before?: TlaValue;
    after?: TlaValue;
    label?: string;
}

/** The elements of a set before and after a step. Elements with the same key are the same thing with other values. */
export function matchedElements(before = TlaValue.ofSet([]), after = TlaValue.ofSet([]), traceValues: TlaTraceValues): MatchedElement[] {
    const removed = elementsOnlyIn(before, after), added = elementsOnlyIn(after, before), kept = before.parts.map(([, element]) => element).filter(element => !removed.includes(element));
    const key = (removed[0] && traceValues.keyOf(removed[0])) ?? keyOf(before, after, removed, added);
    const keyValue = (element: TlaValue) => key === undefined ? undefined : element.field(key)?.text;
    const nextOf = (old: TlaValue) => added.find(element => keyValue(old) !== undefined && keyValue(element) === keyValue(old)), next = removed.map(nextOf);
    return [...kept.map(element => ({ before: element, after: element })),
        ...removed.map((old, i) => next[i] ? { before: old, after: next[i], label: key + ": " + keyValue(old) } : { before: old }),
        ...added.filter(element => !next.includes(element)).map(element => ({ after: element }))];
}

function changesOfSet(before: TlaValue, after: TlaValue, traceValues: TlaTraceValues, path: string[]): PartChange[] {
    const elements = matchedElements(before, after, traceValues);
    const removed = elements.flatMap(({ before, after }) => before && !after ? [before] : []), added = elements.flatMap(({ before, after }) => after && !before ? [after] : []);
    return [...elements.flatMap(({ before, after, label }) => before && after && label ? changedParts(before, after, traceValues, [...path, label]) : []),
        ...(removed.length + added.length > 0 ? [{ path, before: removed, after: added, hasElements: true }] : [])];
}

function elementsOnlyIn(set: TlaValue, other: TlaValue): TlaValue[] {
    const others = new Set(other.parts.map(([name]) => name));
    return set.parts.filter(([name]) => !others.has(name)).map(([, element]) => element);
}

// The field that has another simple value in each element of a set, and that
// most of the changed elements keep.
function keyOf(before: TlaValue, after: TlaValue, removed: TlaValue[], added: TlaValue[]): string | undefined {
    const isKey = (field: string) => [before, after].every(({ parts }) => {
        const values = parts.map(([, element]) => element.field(field));
        return values.every(value => value?.isSimple) && new Set(values.map(value => value!.text)).size === values.length;
    });
    const keptValues = (field: string) => removed.filter(old => added.some(now => now.field(field)?.text === old.field(field)?.text)).length;
    const keys = (removed[0]?.parts ?? []).map(([field]) => field).filter(isKey).map(field => ({ field, count: keptValues(field) }));
    return keys.filter(({ count }) => count > 0).sort((a, b) => b.count - a.count)[0]?.field;
}

// The elements between those that the sequences have in common at the start and at the end.
function changeOfLength(before: TlaValue, after: TlaValue, path: string[]): PartChange {
    const [old, now] = [before, after].map(({ parts }) => parts.map(([, element]) => element)), shortest = Math.min(old.length, now.length);
    let start = 0, end = 0;
    while (start < shortest && old[start].text === now[start].text)
        start++;
    while (end < shortest - start && old[old.length - 1 - end].text === now[now.length - 1 - end].text)
        end++;
    return { path, before: old.slice(start, old.length - end), after: now.slice(start, now.length - end), hasElements: true, firstNumber: start + 1 };
}
