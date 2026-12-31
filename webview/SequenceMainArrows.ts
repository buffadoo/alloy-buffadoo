import type { Sequence, SequenceArrow } from "./View";

function thingsMove(sequence: Sequence, { from, to }: SequenceArrow, before: number, after: number): boolean {
    return sequence.states[before].some(({ holder }, thing) =>
        holder?.thing === from && sequence.states[after][thing].holder?.thing === to);
}

/**
 * The sequence with at most one arrow for each step: the one along which a thing
 * goes from one thing to another, and otherwise the first one.
 */
export function withMainArrows(sequence: Sequence, nextOf: (state: number) => number): Sequence {
    const steps = sequence.steps.map((arrows, step) =>
        [arrows.find(arrow => thingsMove(sequence, arrow, step, nextOf(step))) ?? arrows[0]].filter(arrow => arrow !== undefined));
    return { ...sequence, steps };
}
