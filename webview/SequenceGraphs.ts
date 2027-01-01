import type { StepChange } from "./AtomChanges";
import type { Arrow, Box, Graph } from "./Graph";
import type { Sequence, SequenceBox } from "./View";

const plainColor = "#5e5e5e";

/** The states and steps of a Sequence view as graphs, for the cards. */
export class SequenceGraphs {
    /** The numbers of the things at the ends of the arrows. */
    private readonly atArrows: Set<number>;

    constructor(private readonly sequence: Sequence) {
        this.atArrows = new Set(sequence.steps.flat().flatMap(({ from, to }) => [from, to]));
    }

    /** The things in a state, with the arrows of some steps. A thing that the steps only name has a card when it has an arrow. */
    graphOf(state: number, steps: number[]): Graph {
        const boxes = this.sequence.states[state], cards = this.sequence.things.map((_, thing) => this.boxOf(thing, boxes[thing]));
        boxes.forEach(({ holder }, thing) => {
            if (holder !== null)
                cards[holder.thing].parts.push({ ...cards[thing], partBy: holder.variable });
        });
        return { boxes: cards.filter((_, thing) => boxes[thing].holder === null && this.isShown(thing)), edges: steps.flatMap(step => this.arrowsOf(step)) };
    }

    /** The things that differ between two states, by name. */
    changesBetween(before: number, after: number): Map<string, StepChange> {
        return new Map(this.changedThings(before, after).map(thing =>
            [this.sequence.things[thing].name, { kind: "changed", sets: new Map(), fields: new Map() }]));
    }

    changedThings(before: number, after: number): number[] {
        const [old, now] = [before, after].map(state => this.sequence.states[state]);
        return this.sequence.things.map((_, thing) => thing).filter(thing => JSON.stringify(old[thing]) !== JSON.stringify(now[thing]));
    }

    private isShown(thing: number): boolean {
        return !this.sequence.things[thing].isOnlyNamed || this.atArrows.has(thing);
    }

    private boxOf(thing: number, { rows }: SequenceBox): Box {
        const { name, group, color } = this.sequence.things[thing], border = color ?? plainColor;
        return { atom: name, lines: group ? [group, name] : [name], titleLine: group ? 1 : 0, fill: border, border, isBold: false, parts: [],
            values: rows.map(({ name, value }) => [name, value]) };
    }

    private arrowsOf(step: number): Arrow[] {
        const { things, steps } = this.sequence;
        return steps[step].map(({ from, to }) => ({ from: things[from].name, to: things[to].name, relation: "", label: "",
            color: things[from].color ?? plainColor, isBold: false, heads: [false, true] }));
    }
}
