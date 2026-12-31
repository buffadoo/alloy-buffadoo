import type { SequenceChanges, ThingChange } from "./SequenceChanges";
import type { Sequence, SequenceThing } from "./View";

/** The things that have a column in the diagram: those that a step uses or changes. */
export class SequenceColumns {
    /** The number of the thing of each column, in the order in which the steps use them. */
    private readonly things: number[];
    /** What each step changes. */
    private readonly changes: ThingChange[][];

    constructor(private readonly sequence: Sequence, nextOf: (state: number) => number, changes: SequenceChanges) {
        const { states, steps } = sequence;
        this.changes = steps.map((_, step) => changes.between(sequence.things, states[step], states[nextOf(step)]));
        const used = steps.flatMap((arrows, step) =>
            [...arrows.flatMap(({ from, to }) => [from, to]), ...this.changes[step].map(({ thing }) => thing)]);
        this.things = [...new Set(used)];
    }

    get headings(): SequenceThing[] {
        return this.things.map(thing => this.sequence.things[thing]);
    }

    /** The middle of the column of a thing, in percents of the width. */
    middleOf(thing: number): number {
        return (this.numberOf(thing) + 0.5) * 100 / this.things.length;
    }

    numberOf(thing: number): number {
        return this.things.indexOf(thing);
    }

    /** What a step changes, in the order of the columns. */
    changesOf(step: number): ThingChange[] {
        return [...this.changes[step]].sort((a, b) => this.numberOf(a.thing) - this.numberOf(b.thing));
    }
}
