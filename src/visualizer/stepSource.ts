/** The value of a parameter or an expression at a step. */
export interface SourceValue {
    /** The first line and column and the last ones, all from 1 and inclusive. */
    range: [number, number, number, number];
    /** The tuples of the value, each with the names of its atoms. */
    tuples: string[][];
}

/** The text of a predicate that names a step, with the values at the step, as the server gives it. */
export interface StepSource {
    file: string;
    firstLine: number;
    /** The whole lines with the predicate, as they were when the command was executed. */
    text: string;
    parameters: SourceValue[];
    expressions: SourceValue[];
}

const longestSet = 4;

/** A value as Alloy writes it, with only the first tuples of a large one. */
export function valueText(tuples: string[][]): string {
    const texts = tuples.map(tuple => tuple.join(' -> '));
    if (texts.length === 0)
        return 'none';
    if (texts.length <= longestSet)
        return texts.join(' + ');
    return `${texts.slice(0, longestSet).join(' + ')} + ${texts.length - longestSet} more`;
}

/** The text of the model in the range of a value, on one line. */
function textInRange({ text, firstLine }: StepSource, [line, column, lastLine, lastColumn]: SourceValue['range']): string {
    const lines = text.split('\n').slice(line - firstLine, lastLine - firstLine + 1);
    lines[lines.length - 1] = lines[lines.length - 1].slice(0, lastColumn);
    lines[0] = lines[0].slice(column - 1);
    return lines.join(' ').replace(/\s+/g, ' ').trim();
}

/** For each line of the model, counted from 0, the values to show after it, as in "r = Room1". */
export function notesOfLines(source: StepSource): Map<number, string[]> {
    const notes = new Map<number, Set<string>>();
    for (const { range, tuples } of [...source.parameters, ...source.expressions]) {
        const line = range[2] - 1;
        notes.set(line, (notes.get(line) ?? new Set()).add(`${textInRange(source, range)} = ${valueText(tuples)}`));
    }
    return new Map([...notes].map(([line, texts]) => [line, [...texts]]));
}

/** Whether the lines of a file still have the text that the predicate had when the command was executed. */
export function isUnchanged({ text, firstLine }: StepSource, fileText: string): boolean {
    const lines = text.split(/\r?\n/), present = fileText.split(/\r?\n/).slice(firstLine - 1, firstLine - 1 + lines.length);
    return text !== '' && present.length === lines.length && lines.every((line, place) => line.replace(/\r$/, '') === present[place]);
}
