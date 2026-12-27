type Kind = "record" | "function" | "set" | "sequence" | "simple";

/** A part of a value: the name of a field, an argument of a function or a number in a sequence, and its value. */
type Part = [name: string, value: TlaValue];

const brackets: [Kind, string, string][] = [["record", "[", "]"], ["set", "{", "}"], ["sequence", "<<", ">>"], ["function", "(", ")"]];

/** The parts of the text between the separators that are not in brackets or in a string. */
export function splitOutsideBrackets(text: string, separator: string): string[] {
    const parts: string[] = [];
    let depth = 0, start = 0;
    for (const { 0: token, index } of text.matchAll(/"(?:[^"\\]|\\.)*"|<<|>>|[[\]{}()]|, | @@ | \|-> | :> /g)) {
        if (["<<", "[", "{", "("].includes(token))
            depth++;
        else if ([">>", "]", "}", ")"].includes(token))
            depth--;
        else if (depth === 0 && token === separator) {
            parts.push(text.slice(start, index));
            start = index + separator.length;
        }
    }
    return text ? [...parts, text.slice(start)] : [];
}

/** The short text of values with commas between them. */
export function shortTextOf(values: string): string {
    return splitOutsideBrackets(values, ", ").map(value => new TlaValue(value).shortText).join(", ");
}

/** A value of TLA+ with its parts, from the text that the program writes. */
export class TlaValue {
    readonly parts: Part[];
    private readonly kind: Kind;

    constructor(readonly text: string) {
        const [kind, open, close] = brackets.find(([, start, end]) => text.startsWith(start) && text.endsWith(end)) ?? ["simple" as const, "", ""];
        this.kind = kind;
        this.parts = kind === "simple" ? [] : this.partsIn(text.slice(open.length, text.length - close.length));
    }

    static ofSet(elements: string[]): TlaValue {
        return new TlaValue("{" + elements.join(", ") + "}");
    }

    get isSet(): boolean {
        return this.kind === "set";
    }

    get isRecord(): boolean {
        return this.kind === "record";
    }

    get isSequence(): boolean {
        return this.kind === "sequence";
    }

    get isSimple(): boolean {
        return this.kind === "simple";
    }

    /** Whether the value has no parts inside its parts, so that it is short on one line. */
    get isFlat(): boolean {
        return this.parts.every(([, { parts }]) => parts.length === 0);
    }

    /** The part with the name, or undefined. */
    part(name: string): TlaValue | undefined {
        return this.parts.find(([part]) => part === name)?.[1];
    }

    hasKindOf({ kind }: TlaValue): boolean {
        return this.kind === kind;
    }

    /** The value of a field of a record, or undefined. */
    field(name: string): TlaValue | undefined {
        return this.kind === "record" ? this.part(name) : undefined;
    }

    /** Whether the other value has parts with the same names. */
    hasPartsOf({ kind, parts }: TlaValue): boolean {
        return this.kind === kind && !this.isSimple && this.parts.map(([name]) => name).join("\n") === parts.map(([name]) => name).join("\n");
    }

    /** The text in which the parts inside the parts are left out. The only element of a set or sequence is no such part. */
    get shortText(): string {
        const isAround = this.parts.length === 1 && (this.isSet || this.isSequence);
        return this.textWith(value => isAround ? value.shortText : value.textWith(() => "\u2026"));
    }

    private textWith(textOf: (value: TlaValue) => string): string {
        if (this.parts.length === 0)
            return this.text;
        const [, open, close] = brackets.find(([kind]) => kind === this.kind)!, texts = this.parts.map(([name, value]) => [name, textOf(value)]);
        if (texts.every(([, text]) => text === "\u2026"))
            return open + "\u2026" + close;
        const arrow = { record: " |-> ", function: " :> " }[this.kind as string];
        return open + texts.map(([name, text]) => arrow ? name + arrow + text : text).join(this.kind === "function" ? " @@ " : ", ") + close;
    }

    private partsIn(text: string): Part[] {
        if (this.isSet || this.isSequence)
            return splitOutsideBrackets(text, ", ").map((element, i) => [this.isSet ? element : String(i + 1), new TlaValue(element)]);
        const [separator, arrow] = this.kind === "record" ? [", ", " |-> "] : [" @@ ", " :> "];
        return splitOutsideBrackets(text, separator).map(part => {
            const [name, value] = splitOutsideBrackets(part, arrow);
            return [name, new TlaValue(value ?? "")];
        });
    }
}
