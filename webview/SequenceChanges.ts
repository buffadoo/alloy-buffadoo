import type { TlaTraceValues } from "./TlaTraceValues";
import { TlaValue } from "./TlaValue";
import { changedParts, type PartChange } from "./TlaValueChanges";
import type { SequenceBox, SequenceThing } from "./View";

/** What a step changes in a thing and in the things inside it. */
export interface ThingChange {
    thing: number;
    texts: string[];
}

/** A change of a variable or of a part of its value. The place is its name as the model writes it. */
interface PlacedChange {
    place: string;
    text: string;
}

/** What steps change in the boxes of the things, as texts. */
export class SequenceChanges {
    /** The values of an Alloy trace are sets of atoms, and have no trace values. */
    constructor(private readonly traceValues: TlaTraceValues | undefined) {}

    /** The changes between two states. Those of a thing without own values are at the thing that it is inside. */
    between(things: SequenceThing[], before: SequenceBox[], after: SequenceBox[]): ThingChange[] {
        const placesOfThings = new Map<number, Map<string, string[]>>();
        const add = (boxes: SequenceBox[], thing: number, { place, text }: PlacedChange) => {
            const outer = thingWithValues(boxes, thing), places = placesOfThings.get(outer) ?? new Map<string, string[]>();
            placesOfThings.set(outer, places.set(place, [...places.get(place) ?? [], text]));
        };
        things.forEach(({ name }, thing) => {
            const old = before[thing].holder, now = after[thing].holder;
            const isMoved = JSON.stringify(old) !== JSON.stringify(now);
            if (isMoved && old)
                add(before, old.thing, { place: placeOf(things[old.thing], old.variable), text: "− " + name });
            if (isMoved && now)
                add(after, now.thing, { place: placeOf(things[now.thing], now.variable), text: "+ " + name });
            for (const change of this.changesInBox(things[thing], before[thing], after[thing]))
                add(after, thing, change);
        });
        return [...placesOfThings].map(([thing, places]) =>
            ({ thing, texts: [...places].map(([place, texts]) => place + ": " + texts.join(", ")) }));
    }

    /** The changes between two boxes, one for each changed part of a value. */
    private changesInBox(thing: SequenceThing, before: SequenceBox, after: SequenceBox): PlacedChange[] {
        const valueIn = ({ rows }: SequenceBox, name: string) => rows.find(row => row.name === name)?.value;
        const names = [...new Set([...before.rows, ...after.rows].map(({ name }) => name))];
        return names.flatMap(name => this.changesOf(valueIn(before, name), valueIn(after, name)).map(change =>
            ({ place: [placeOf(thing, name), ...change.path].join("."), text: textOfChange(change) })));
    }

    private changesOf(before: string | undefined, after: string | undefined): PartChange[] {
        if (this.traceValues && before !== undefined && after !== undefined)
            return changedParts(new TlaValue(before), new TlaValue(after), this.traceValues);
        const [old, now] = [before, after].map(text => text === undefined || text === "none" ? [] : text.split(", "));
        const hasElements = old.length > 1 || now.length > 1, valuesOf = (atoms: string[], others: string[]) =>
            atoms.filter(atom => !others.includes(atom)).map(atom => new TlaValue(atom));
        return before === after ? [] : [{ path: [], before: valuesOf(old, now), after: valuesOf(now, old), hasElements }];
    }
}

// A variable of a thing: that of an atom in Alloy, or that for an argument in TLA+. The variable is "" when the thing is the variable.
function placeOf({ name, argument }: SequenceThing, variable: string): string {
    if (variable === "")
        return name;
    return argument ? `${variable}[${argument}]` : `${name}.${variable}`;
}

// A thing that has own values, or that is not inside another one.
function thingWithValues(boxes: SequenceBox[], thing: number): number {
    const { holder, rows } = boxes[thing];
    return holder === null || rows.length > 0 ? thing : thingWithValues(boxes, holder.thing);
}

// The whole values, with their numbers in a sequence, so that other changes have another text.
function textOfChange({ before, after, hasElements, firstNumber }: PartChange): string {
    const textsOf = (values: TlaValue[]) => values.map(({ text }, i) => (firstNumber ? `${firstNumber + i}: ` : "") + text);
    if (hasElements)
        return [...textsOf(after).map(text => "+ " + text), ...textsOf(before).map(text => "− " + text)].join(", ");
    return `${textsOf(before).join(", ") || "none"} → ${textsOf(after).join(", ") || "none"}`;
}
