/** A name of a model as the language server lists it, with its place in the text. */
export interface ListedName {
    name: string;
    /** The number that the language server protocol gives to the kind of the name. */
    kind: number;
    offset: number;
}

const predicateKind = 17;

/** The names of a model that a trace check can use. */
export class ModelNames {
    /** variables has the variable sigs and fields of the model and of the files that it opens. */
    constructor(private readonly text: string, private readonly names: ListedName[], readonly variables: string[]) { }

    /** The predicates without parameters, and without those that Alloy adds for the commands, such as run$1 and $$Default. */
    get predicates(): string[] {
        return this.names.filter(name => name.kind === predicateKind && !name.name.includes('$') && !this.hasParameters(name)).map(({ name }) => name);
    }

    private hasParameters({ name, offset }: ListedName): boolean {
        const start = this.text.indexOf(name, offset);
        return /^\s*[[(]/.test(this.text.slice(start + name.length));
    }
}
