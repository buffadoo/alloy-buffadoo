import type { SequenceChanges, ThingChange } from "./SequenceChanges";
import type { Sequence, SequenceThing } from "./View";

/** A line of the label below an arrow. */
export interface ChangeLine {
    text: string;
    /** Whether it is the first change of a thing at an end of the arrow. */
    isFirstAtEnd: boolean;
}

/** The things that have a column in the diagram: those that a step uses or changes. */
export class SequenceColumns {
    /** The number of the thing of each column, in the order in which the steps use them. */
    private readonly things: number[];
    /** What each step changes. */
    private readonly changes: ThingChange[][];
    /** All that each step changes, also in things without a column. */
    private readonly allChanges: ThingChange[][];

    /**
     * Without details, a step that has an arrow has no changes here, and another
     * step only one: at a thing that has a column for its arrows when there is one.
     */
    constructor(private readonly sequence: Sequence, nextOf: (state: number) => number, changes: SequenceChanges, hasDetails: boolean) {
        const { states, steps } = sequence;
        const withArrows = new Set(steps.flat().flatMap(({ from, to }) => [from, to]));
        this.allChanges = steps.map((_, step) => changes.between(sequence.things, states[step], states[nextOf(step)]));
        this.changes = this.allChanges.map((all, step) => {
            if (hasDetails)
                return all;
            const shown = all.find(({ thing }) => withArrows.has(thing)) ?? all[0];
            return shown && steps[step].length === 0 ? [shown] : [];
        });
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

    /** All that a step changes, with one line for each variable. Those of the things at the ends of its arrow come first. */
    linesOf(step: number, ends: number[]): ChangeLine[] {
        const all = this.allChanges[step], atEnds = ends.flatMap(thing => all.filter(change => change.thing === thing));
        return [...atEnds, ...all.filter(change => !atEnds.includes(change))].flatMap(change =>
            change.texts.map((text, i) => ({ text, isFirstAtEnd: i === 0 && atEnds.includes(change) })));
    }

    /** What a step changes, in the order of the columns. */
    changesOf(step: number): ThingChange[] {
        return [...this.changes[step]].sort((a, b) => this.numberOf(a.thing) - this.numberOf(b.thing));
    }
}
