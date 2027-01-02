import type { Sequence } from "./View";

/** The sequence for the cards: with the containment that the file beside the model defines. */
export function withWrittenPlaces(sequence: Sequence): Sequence {
    const { picture } = sequence;
    return { ...sequence, things: picture.things, states: picture.states };
}
