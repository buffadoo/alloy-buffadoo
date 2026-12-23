// What the user hides in the graphs of the modern look. A rule is {kind, value,
// name}: "around" shows only an atom and the atoms that an arrow connects to
// it, "atom" and "sig" hide an atom and all atoms of a sig, and "relation" and
// "onlyRelation" hide the arrows of a relation and those of all others.
// The rules stay when another step or instance is shown.

// The sig of an atom, as "lamp/Light" for "lamp/Light$0", or undefined for a
// box that is not of an atom, as in a metamodel.
function sigOf(atom) {
    return /^(.+)\$\d+$/.exec(atom)?.[1];
}

function atomsIn(boxes) {
    return boxes.flatMap(box => [box.atom, ...atomsIn(box.parts)]);
}

// The boxes without the hidden ones and what is in them.
function withoutHidden(boxes, isHidden) {
    return boxes.filter(box => !isHidden(box.atom)).map(box => ({ ...box, parts: withoutHidden(box.parts, isHidden) }));
}

// The boxes of the atoms, with all that is in them, and the boxes around them.
function boxesOf(boxes, atoms) {
    return boxes.flatMap(box => {
        if (atoms.has(box.atom))
            return [box];
        const parts = boxesOf(box.parts, atoms);
        return parts.length > 0 ? [{ ...box, parts }] : [];
    });
}

function isSameRule(a, b) {
    return a.kind === b.kind && a.value === b.value;
}

class GraphFilter {
    constructor(rules = []) {
        this.rules = rules;
    }

    // Adds a rule in the place of the ones that contradict it.
    add(rule) {
        const isReplaced = {
            around: old => old.kind === "around",
            atom: old => old.kind === "around" && old.value === rule.value,
            sig: old => old.kind === "around" && sigOf(old.value) === rule.value,
            relation: old => old.kind === "onlyRelation" && old.value === rule.value,
            onlyRelation: old => old.kind === "onlyRelation" || (old.kind === "relation" && old.value === rule.value)
        }[rule.kind];
        this.rules = [...this.rules.filter(old => !isReplaced(old) && !isSameRule(old, rule)), rule];
    }

    remove(rule) {
        this.rules = this.rules.filter(old => !isSameRule(old, rule));
    }

    clear() {
        this.rules = [];
    }

    // The graphs that the page shows together, as VizCards.show takes them,
    // without what is hidden. An atom that is a neighbour in one of the graphs
    // stays in all of them.
    apply(states) {
        const visible = states.map(state => state.graph ? { ...state, graph: this.withoutHiddenParts(state.graph) } : state);
        const graphs = visible.map(({ graph }) => graph).filter(graph => graph);
        const around = this.rules.find(rule => rule.kind === "around");
        if (!around || !this.isShown(around, graphs))
            return visible;
        const near = this.neighbourhood(around.value, graphs);
        return visible.map(state => state.graph ? { ...state, graph: this.connected(boxesOf(state.graph.boxes, near), state.graph.edges) } : state);
    }

    // False when the atom around which the graphs are shown is in none of them.
    // The rule does nothing then.
    isShown(rule, graphs) {
        return rule.kind !== "around" || graphs.some(({ boxes }) => atomsIn(boxes).includes(rule.value));
    }

    withoutHiddenParts({ boxes, edges }) {
        const has = (kind, value) => this.rules.some(rule => rule.kind === kind && rule.value === value);
        const only = this.rules.find(rule => rule.kind === "onlyRelation");
        return this.connected(withoutHidden(boxes, atom => has("atom", atom) || has("sig", sigOf(atom))),
            edges.filter(({ relation }) => only ? relation === only.value : !has("relation", relation)));
    }

    // A graph with the arrows of which both ends are in the boxes.
    connected(boxes, edges) {
        const atoms = new Set(atomsIn(boxes));
        return { boxes, edges: edges.filter(({ from, to }) => atoms.has(from) && atoms.has(to)) };
    }

    neighbourhood(atom, graphs) {
        const near = new Set([atom]);
        for (const { from, to } of graphs.flatMap(({ edges }) => edges))
            if (from === atom || to === atom)
                near.add(from).add(to);
        return near;
    }
}

if (typeof module === "object")
    module.exports = { GraphFilter, sigOf, atomsIn };
