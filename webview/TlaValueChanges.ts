import type { TraceVariable } from "./LastingValues";
import { TlaValue } from "./TlaValue";

/** A part of a value that a step changes. A set or sequence has the elements that it lost and got. */
export interface PartChange {
    /** The steps to the part in the value, as in ' "b1"' and '.state'. */
    path: string[];
    before: TlaValue[];
    after: TlaValue[];
    hasElements: boolean;
}

/** The parts of a variable that the step to its state changes. */
export function partsChangedByStep({ values, added, removed }: Pick<TraceVariable, "values" | "added" | "removed">): PartChange[] {
    return changedPartsOfVariable([...values.filter(value => !added.includes(value)), ...removed], values);
}

/** The changed parts of a variable. The trace has the elements of a set, and any other value as the only one. */
export function changedPartsOfVariable(before: string[], after: string[]): PartChange[] {
    const isSet = before.length !== 1 || after.length !== 1 || [...before, ...after].includes("{}");
    const valueOf = (values: string[]) => isSet ? TlaValue.ofSet(values.filter(value => value !== "{}")) : new TlaValue(values[0]);
    return changedParts(valueOf(before), valueOf(after));
}

/** The parts that differ between the values, as deep as both have the same parts. */
export function changedParts(before: TlaValue, after: TlaValue, path: string[] = []): PartChange[] {
    if (before.text === after.text)
        return [];
    if (before.isSet && after.isSet)
        return changesOfSet(before, after, path);
    if (before.hasPartsOf(after))
        return before.parts.flatMap(([name, value], i) => changedParts(value, after.parts[i][1], [...path, before.pathTo(name)]));
    if (before.isSequence && after.isSequence)
        return [changeOfLength(before, after, path)];
    return [{ path, before: [before], after: [after], hasElements: false }];
}

// An element with the same key before and after the step is the same thing with other values.
function changesOfSet(before: TlaValue, after: TlaValue, path: string[]): PartChange[] {
    const removed = elementsOnlyIn(before, after), added = elementsOnlyIn(after, before), key = keyOf(before, after, removed, added);
    const keyValue = (element: TlaValue) => key === undefined ? undefined : element.field(key)?.text;
    const pairs = removed.flatMap(old => {
        const now = added.find(element => key !== undefined && keyValue(element) === keyValue(old));
        return now ? [[old, now]] : [];
    });
    const rest = { before: removed.filter(old => !pairs.some(([paired]) => paired === old)), after: added.filter(now => !pairs.some(([, paired]) => paired === now)) };
    return [...pairs.flatMap(([old, now]) => changedParts(old, now, [...path, " " + keyValue(old)])),
        ...(rest.before.length + rest.after.length > 0 ? [{ path, ...rest, hasElements: true }] : [])];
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
    return { path, before: old.slice(start, old.length - end), after: now.slice(start, now.length - end), hasElements: true };
}
