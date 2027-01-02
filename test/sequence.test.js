// The graphs and columns of the Sequence view: node --test test/sequence.test.js
const test = require("node:test"), assert = require("node:assert");
const { SequenceGraphs } = require("../out/test/webview/SequenceGraphs.js");
const { withWrittenPlaces } = require("../out/test/webview/WrittenSequence.js");
const { withMainArrows } = require("../out/test/webview/SequenceMainArrows.js");
const { SequenceColumns } = require("../out/test/webview/SequenceColumns.js");

const { SequenceChanges } = require("../out/test/webview/SequenceChanges.js");
const { TlaTraceValues } = require("../out/test/webview/TlaTraceValues.js");

const inside = (thing, variable = "keys") => ({ thing, variable });
const box = (value, holder = null) => ({ rows: value === undefined ? [] : [{ name: "level", value }], holder });
// A key goes from the desk to the guest, and then the level of the tank changes.
const sequence = {
    things: ["Tank", "Guest", "Desk", "Key"].map(name => ({ name, group: name === "Tank" ? "Hotel" : "", color: name === "Desk" ? "#336699" : null })),
    states: [[box("0"), box(), box(), box(undefined, inside(2))], [box("0"), box(), box(), box(undefined, inside(1))], [box("1"), box(), box(), box(undefined, inside(1))]],
    steps: [[{ from: 2, to: 1 }], [], []]
};

test("draws a thing inside its holder", () => {
    const { boxes, edges } = new SequenceGraphs(sequence).graphOf(1, [0]);
    assert.deepStrictEqual(boxes.map(({ atom, parts }) => [atom, parts.map(part => part.atom)]), [["Tank", []], ["Guest", ["Key"]], ["Desk", []]]);
    assert.deepStrictEqual(edges.map(({ from, to, color }) => [from, to, color]), [["Desk", "Guest", "#336699"]]);
});

test("draws a thing that the steps only name when it has an arrow", () => {
    const withCook = { ...sequence, things: [...sequence.things, { name: "Cook", group: "", color: null, isOnlyNamed: true }],
        states: sequence.states.map(boxes => [...boxes, box()]) };
    const atoms = steps => new SequenceGraphs({ ...withCook, steps }).graphOf(0, []).boxes.map(({ atom }) => atom);
    assert.deepStrictEqual(atoms(sequence.steps), ["Tank", "Guest", "Desk"]);
    assert.deepStrictEqual(atoms([[{ from: 4, to: 0 }], [], []]), ["Tank", "Guest", "Desk", "Cook"]);
});

test("draws the cards as the place file tells", () => {
    const things = [...sequence.things, { name: "Safe", group: "", color: null }], states = sequence.states.map(([tank, guest, desk, key]) =>
        [tank, { ...guest, holder: inside(0, "") }, desk, key, box(undefined, inside(0, ""))]);
    const written = withWrittenPlaces({ ...sequence, picture: { things, states, hidden: [2] } }), graphs = new SequenceGraphs(written);
    const { boxes, edges } = graphs.graphOf(0, [0]);
    assert.deepStrictEqual(boxes.map(({ atom, parts }) => [atom, parts.map(part => part.atom)]), [["Tank", ["Guest", "Safe"]], ["Key", []]]);
    assert.deepStrictEqual(edges, []);
    assert.deepStrictEqual([...graphs.changesBetween(0, 1).keys()], ["Key"]);
    assert.strictEqual(withWrittenPlaces(sequence), sequence);
});

test("draws a thing that stays in its place above those that come and go", () => {
    const things = ["Room", "Guest", "Lock"].map(name => ({ name, group: "", color: null })), lock = box(undefined, inside(0, ""));
    const states = [[box(), box(undefined, inside(0)), lock], [box(), box(), lock]];
    const partsIn = state => new SequenceGraphs({ things, states, steps: [[], []] }).graphOf(state, []).boxes[0].parts.map(({ atom }) => atom);
    assert.deepStrictEqual([partsIn(0), partsIn(1)], [["Lock", "Guest"], ["Lock"]]);
});

test("gives a card the name, the group and the values of a thing", () => {
    const [tank] = new SequenceGraphs(sequence).graphOf(2, []).boxes;
    assert.deepStrictEqual([tank.lines, tank.titleLine, tank.values], [["Hotel", "Tank"], 1, [["level", "1"]]]);
});

test("tells which values cannot change", () => {
    const rows = [{ name: "price", value: "3", isFixed: true }, { name: "owner", value: "Guest", isFixed: false }];
    const [book] = new SequenceGraphs({ things: [{ name: "Book", group: "", color: null }], states: [[{ rows, holder: null }]], steps: [[]] }).graphOf(0, []).boxes;
    assert.deepStrictEqual([book.values.map(([name]) => name), book.fixedValues], [["price", "owner"], ["price"]]);
});

test("marks the things that a step changes", () => {
    const graphs = new SequenceGraphs(sequence);
    assert.deepStrictEqual([...graphs.changesBetween(0, 1).keys()], ["Key"]);
    assert.deepStrictEqual([...graphs.changesBetween(1, 2).keys()], ["Tank"]);
});

test("has a column for each thing that a step uses, in the order of the steps", () => {
    const columns = new SequenceColumns(sequence, state => Math.min(state + 1, 2), new SequenceChanges(undefined), true);
    assert.deepStrictEqual(columns.headings.map(({ name }) => name), ["Desk", "Guest", "Tank"]);
    assert.strictEqual(columns.middleOf(1), 50);
    assert.deepStrictEqual(columns.changesOf(1), [{ thing: 0, texts: ["Tank.level: 0 → 1"] }]);
});

test("has without details only the change of a step that has no arrow", () => {
    const columns = new SequenceColumns(sequence, state => Math.min(state + 1, 2), new SequenceChanges(undefined), false);
    assert.deepStrictEqual([0, 1, 2].map(step => columns.changesOf(step).map(({ thing }) => thing)), [[], [0], []]);
});

test("has all changes of a step, first those at both ends of its arrow", () => {
    const columns = new SequenceColumns(sequence, state => Math.min(state + 1, 2), new SequenceChanges(undefined), false);
    assert.deepStrictEqual([[0, 2, 1], [1, 1, 0], [1, 1, 2]].map(([step, from, to]) => columns.linesOf(step, [from, to]).map(({ text }) => text)),
        [["Desk.keys: − Key", "Guest.keys: + Key"], ["Tank.level: 0 → 1"], ["Tank.level: 0 → 1"]]);
});

test("knows the first change at each end of an arrow", () => {
    const row = (name, value) => ({ name, value }), node = (...rows) => ({ rows, holder: null });
    const states = [[node(row("term", "0"), row("state", "Follower")), node(row("term", "0")), node(row("x", "0"))],
        [node(row("term", "1"), row("state", "Leader")), node(row("term", "1")), node(row("x", "1"))]];
    const nodes = { things: ["n3", "n2", "other"].map(name => ({ name, group: "", color: null })), states, steps: [[{ from: 0, to: 1 }], []] };
    const columns = new SequenceColumns(nodes, state => Math.min(state + 1, 1), new SequenceChanges(undefined), false);
    assert.deepStrictEqual(columns.linesOf(0, [0, 1]).map(({ text, isFirstAtEnd }) => [text, isFirstAtEnd]),
        [["n3.term: 0 → 1", true], ["n3.state: Follower → Leader", false], ["n2.term: 0 → 1", true], ["other.x: 0 → 1", false]]);
});

test("chooses the arrow along which a thing goes, and otherwise the first arrow", () => {
    const move = { from: 2, to: 1 }, other = { from: 0, to: 1 }, next = state => Math.min(state + 1, 2);
    const { steps } = withMainArrows({ ...sequence, steps: [[other, move], [other, move], []] }, next);
    assert.deepStrictEqual(steps, [[move], [other], []]);
});

test("shows what goes from one thing to another, and what changes inside a thing", () => {
    const { things, states: [before] } = sequence, changes = new SequenceChanges(undefined), byName = after =>
        Object.fromEntries(changes.between(things, before, after).map(({ thing, texts }) => [things[thing].name, texts]));
    assert.deepStrictEqual(byName(sequence.states[1]), { Desk: ["Desk.keys: − Key"], Guest: ["Guest.keys: + Key"] });
    assert.deepStrictEqual(byName([box("0"), box(), box(), box("2", inside(2))]), { Key: ["Key.level: none → 2"] });
    assert.deepStrictEqual(byName([box("0"), box(undefined, inside(2)), box(), box(undefined, inside(1))]), { Desk: ["Desk.keys: + Guest, − Key", "Guest.keys: + Key"] });
    assert.deepStrictEqual(byName([box("0"), box(), box(), box(undefined, inside(2, "lost"))]), { Desk: ["Desk.keys: − Key", "Desk.lost: + Key"] });
    assert.deepStrictEqual(byName([box("0"), box(), box(), box(undefined, inside(2, ""))]), { Desk: ["Desk.keys: − Key", "Desk: + Key"] });
    assert.deepStrictEqual(byName(before), {});
});

test("shows only the part of a value that a step changes", () => {
    const row = value => ({ rows: [{ name: "", value }], holder: null });
    const texts = (changes, before, after) => changes.between([{ name: "x" }], [row(before)], [row(after)]).flatMap(({ texts }) => texts);
    const tla = new SequenceChanges(new TlaTraceValues([])), alloy = new SequenceChanges(undefined);
    assert.deepStrictEqual(texts(tla, '{"a", "b"}', '{"b", "c"}'), ['x: + "c", − "a"']);
    assert.deepStrictEqual(texts(tla, "<<>>", "<<4>>"), ["x: + 1: 4"]);
    assert.deepStrictEqual(texts(tla, "<<4>>", "<<4, 4>>"), ["x: + 2: 4"]);
    assert.deepStrictEqual(texts(tla, "<<4, 5, 6>>", "<<6>>"), ["x: − 1: 4, − 2: 5"]);
    assert.deepStrictEqual(texts(tla, "{{<<0, 1>>, <<0, 2>>}}", "{{<<0, 2>>, <<0, 3>>}}"), ["x: + {<<0, 2>>, <<0, 3>>}, − {<<0, 1>>, <<0, 2>>}"]);
    assert.deepStrictEqual(texts(tla, "[x |-> 1, y |-> 2]", "[x |-> 1, y |-> 3]"), ["x.y: 2 → 3"]);
    assert.deepStrictEqual(texts(alloy, "none", "Key1"), ["x: none → Key1"]);
    assert.deepStrictEqual(texts(alloy, "Key0, Key1", "Key1"), ["x: − Key0"]);
    assert.deepStrictEqual(texts(alloy, "Key1", "Key1"), []);
    const ofNode = { name: "Node 2", argument: "2" }, active = value => ({ rows: [{ name: "active", value }], holder: null });
    assert.deepStrictEqual(tla.between([ofNode], [active("TRUE")], [active("FALSE")]), [{ thing: 0, texts: ["active[2]: TRUE → FALSE"] }]);
});
