import type { Sequence } from "./View";

/** The sequence for the cards: with the places that the place file of the model tells, if there is one. */
export function withWrittenPlaces(sequence: Sequence): Sequence {
    const { picture } = sequence;
    return picture ? { ...sequence, things: picture.things, states: picture.states } : sequence;
}
