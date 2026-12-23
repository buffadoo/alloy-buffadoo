/** A sig, field or skolem of an instance, with its tuples in a state, as "Light$0->Red$0". */
export interface Relation {
    name: string;
    tuples: string[];
}

function withoutThis(name: string): string {
    return name.replace(/^this\//, "");
}

function childrenOf(parent: Element, tag: string): Element[] {
    return [...parent.children].filter(child => child.tagName === tag);
}

function tupleOf(tuple: Element): string {
    return childrenOf(tuple, "atom").map(atom => withoutThis(atom.getAttribute("label")!)).join("->");
}

function relationsOf(instance: Element): Relation[] {
    const sigs = childrenOf(instance, "sig"), labelOf = (e: Element) => withoutThis(e.getAttribute("label")!);
    const names = new Map(sigs.map(sig => [sig.getAttribute("ID"), labelOf(sig)]));
    // The file gives a sig only the atoms that are in none of its children.
    const atomsOf = (sig: Element): string[] => [...childrenOf(sig, "atom").map(atom => withoutThis(atom.getAttribute("label")!)),
        ...sigs.filter(child => child.getAttribute("parentID") === sig.getAttribute("ID")).flatMap(atomsOf)];
    const tuplesOf = (e: Element) => childrenOf(e, "tuple").map(tupleOf);
    return [
        ...sigs.filter(sig => sig.getAttribute("builtin") !== "yes").map(sig => ({ name: labelOf(sig), tuples: atomsOf(sig).sort() })),
        ...childrenOf(instance, "field").map(field =>
            ({ name: names.get(field.getAttribute("parentID")) + "." + labelOf(field), tuples: tuplesOf(field) })),
        ...childrenOf(instance, "skolem").map(skolem => ({ name: labelOf(skolem), tuples: tuplesOf(skolem) }))];
}

/** The relations of an instance file in each of its states. */
export function statesOfFile(xml: string): Relation[][] {
    const { documentElement } = new DOMParser().parseFromString(xml, "text/xml");
    const instances = childrenOf(documentElement, "instance");
    if (instances.length === 0)
        throw new Error("The file of the instance has no instance");
    return instances.map(relationsOf);
}
