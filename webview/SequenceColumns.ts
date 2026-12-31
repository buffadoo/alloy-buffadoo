import type { SequenceChanges } from "./SequenceChanges";
import { SequenceGraphs } from "./SequenceGraphs";
import type { Sequence, SequenceThing } from "./View";

/** What a step changes in a thing. */
export interface ThingChange {
    thing: number;
    texts: string[];
}

/** The things that have a column in the diagram: those that a step uses or changes. */
export class SequenceColumns {
    /** The number of the thing of each column, in the order in which the steps use them. */
    private readonly things: number[];

    constructor(private readonly sequence: Sequence, private readonly nextOf: (state: number) => number, private readonly changes: SequenceChanges) {
        const used = sequence.steps.flatMap((arrows, step) =>
            [...arrows.flatMap(({ from, to }) => [from, to]), ...this.changedThings(step)]);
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
        const { states } = this.sequence, next = states[this.nextOf(step)];
        return this.changedThings(step).sort((a, b) => this.numberOf(a) - this.numberOf(b))
            .map(thing => ({ thing, texts: this.changes.textsOf(states[step][thing], next[thing]) }));
    }

    /** The things that a step changes, without those that are drawn inside another one. */
    private changedThings(step: number): number[] {
        const boxes = this.sequence.states[step];
        return new SequenceGraphs(this.sequence).changedThings(step, this.nextOf(step)).filter(thing => boxes[thing].holder === null);
    }
}
