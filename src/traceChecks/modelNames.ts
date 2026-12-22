/** A name of a model as the language server lists it, with its place in the text. */
export interface ListedName {
    name: string;
    /** The number that the language server protocol gives to the kind of the name. */
    kind: number;
    containerName?: string;
    offset: number;
}

const fieldKind = 8, predicateKind = 17;
// The kinds of the sigs: a class, an enum, a sig with one or no atom, and a member of an enum.
const sigKinds = [5, 10, 19, 22];

/** The names of a model that a trace check can use. */
export class ModelNames {
    constructor(private readonly text: string, private readonly names: ListedName[]) { }

    /** The predicates without parameters, and without $$Default, which Alloy adds to a model without commands. */
    get predicates(): string[] {
        return this.names.filter(name => name.kind === predicateKind && !name.name.startsWith('$') && !this.hasParameters(name)).map(({ name }) => name);
    }

    /** The variable sigs, and the variable fields with the name of their sig. */
    get variables(): string[] {
        return this.names.filter(name => this.isVariable(name))
            .map(({ name, kind, containerName }) => kind === fieldKind ? `${containerName}.${name}` : name);
    }

    private hasParameters({ name, offset }: ListedName): boolean {
        const start = this.text.indexOf(name, offset);
        return /^\s*[[(]/.test(this.text.slice(start + name.length));
    }

    private isVariable({ kind, offset }: ListedName): boolean {
        const before = this.text.slice(Math.max(0, offset - 200), offset);
        return (kind === fieldKind || sigKinds.includes(kind)) && /\bvar\s[\w\s,'"]*$/.test(before);
    }
}
