// The values that a step of a trace set and that no later step changed. Such a
// value can be one that the model forgets to clear.
//
// lastingValues(states) gives [{atom, field, value, before, wasEmpty}] in the
// order of the last state: before is the state before the step that set the
// value, and wasEmpty tells whether the field had no value at the start. An
// atom in a set has the name of the set as field and the value "yes". A new
// atom gives no value for its own sig.
function lastingValues(states) {
    const setAt = new Map(), key = (variable, value) => variable.name + "\n" + value;
    states.forEach((state, i) => state.forEach(variable =>
        variable.added.forEach(value => setAt.set(key(variable, value), i - 1))));
    const atStart = new Set(states[0].filter(v => v.values.length > 0).map(v => v.name));
    return states[states.length - 1].flatMap(variable => variable.values
        .filter(value => setAt.has(key(variable, value)) && !(variable.isSig && isAtomNamedAfter(value, variable.name)))
        .map(value => ({ ...placeOf(variable, value), before: setAt.get(key(variable, value)),
                         wasEmpty: variable.isSig || !atStart.has(variable.name) })));
}

function placeOf(variable, value) {
    return variable.isSig ? { atom: value, field: variable.name, value: "yes" } : { atom: variable.atom, field: variable.field, value };
}

// Whether an atom belongs to a sig by its name, as Light0 to Light.
function isAtomNamedAfter(atom, sig) {
    return atom.replace(/\d+$/, "") === sig;
}

if (typeof module === "object")
    module.exports = { lastingValues, isAtomNamedAfter };
