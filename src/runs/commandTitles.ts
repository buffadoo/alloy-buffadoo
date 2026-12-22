export interface CommandTitle {
    title: string;
    /** The whole title, when title is a shorter form of it. */
    fullTitle?: string;
}

const maximumBodyLength = 60;

/** The titles of the commands of a model. Alloy names a command without a name by its number, such as run$2. */
export class CommandTitles {
    /** The texts of all commands of the model, in their order. */
    constructor(private readonly texts: string[] = []) { }

    /** The title that Alloy gives the command, with the text of the command in the place of a number. */
    titleOf(alloyTitle: string): CommandTitle {
        const numbered = /^(Run|Check) (?:run|check)\$(\d+)(.*)$/s.exec(alloyTitle);
        const body = numbered && bodyOf(this.texts[Number(numbered[2]) - 1] ?? '');
        if (!body)
            return { title: alloyTitle };
        const [, kind, , scope] = numbered;
        const fullTitle = `${kind} ${body}${scope}`;
        return body.length <= maximumBodyLength ? { title: fullTitle }
            : { title: `${kind} ${body.slice(0, maximumBodyLength - 3).trimEnd()}\u2026 }${scope}`, fullTitle };
    }
}

/** The formula of a command with its braces, on one line and without comments, or undefined. */
function bodyOf(text: string): string | undefined {
    const withoutComments = text.replace(/("(?:[^"\\\n]|\\.)*")|\/\*.*?\*\/|(?:\/\/|--)[^\n]*/gs,
        (_, string?: string) => string ?? ' ');
    return /\{.*\}/s.exec(withoutComments)?.[0].replace(/\s+/g, ' ');
}
