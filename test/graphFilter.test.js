const test = require("node:test"), assert = require("node:assert");
const { GraphFilter, atomsIn } = require("../out/test/webview/GraphFilter.js");

const box = (atom, ...parts) => ({ atom, parts });
const edge = (from, relation, to) => ({ from, relation, to });
// A house has rooms, a lamp is drawn inside its room, and a switch controls the lamps.
const before = { graph: { boxes: [box("House$0"), box("Room$0", box("Lamp$0")), box("Room$1", box("Lamp$1")), box("Switch$0")],
    edges: [edge("House$0", "rooms", "Room$0"), edge("House$0", "rooms", "Room$1"), edge("Switch$0", "controls", "Lamp$0")] } };
const after = { graph: { ...before.graph, edges: [edge("House$0", "rooms", "Room$0"), edge("Switch$0", "controls", "Lamp$1")] } };

function shown(states, ...rules) {
    const filter = new GraphFilter();
    rules.forEach(([kind, value]) => filter.add({ kind, value, name: value }));
    return filter.apply(states).map(({ graph }) => [atomsIn(graph.boxes).join(" "), graph.edges.map(e => e.relation + ">" + e.to).join(" ")]);
}

test("without rules the graphs are the same", () => {
    assert.deepStrictEqual(new GraphFilter().apply([before]), [before]);
});

test("a hidden atom takes its arrows and what is in it", () => {
    assert.deepStrictEqual(shown([before], ["atom", "Room$0"]), [["House$0 Room$1 Lamp$1 Switch$0", "rooms>Room$1"]]);
    assert.deepStrictEqual(shown([before], ["sig", "Lamp"]), [["House$0 Room$0 Room$1 Switch$0", "rooms>Room$0 rooms>Room$1"]]);
});

test("the arrows of a relation are hidden, or those of the others", () => {
    assert.strictEqual(shown([before], ["relation", "rooms"])[0][1], "controls>Lamp$0");
    assert.strictEqual(shown([before], ["onlyRelation", "rooms"])[0][1], "rooms>Room$0 rooms>Room$1");
});

test("the neighbours of an atom before and after a step stay in both graphs", () => {
    assert.deepStrictEqual(shown([before, after], ["around", "Switch$0"]),
        [["Room$0 Lamp$0 Room$1 Lamp$1 Switch$0", "controls>Lamp$0"], ["Room$0 Lamp$0 Room$1 Lamp$1 Switch$0", "controls>Lamp$1"]]);
});

test("a hidden relation gives no neighbours", () => {
    assert.deepStrictEqual(shown([before], ["relation", "rooms"], ["around", "House$0"]), [["House$0", ""]]);
});

test("an atom that is not in the graphs hides nothing", () => {
    assert.deepStrictEqual(shown([before], ["around", "House$7"]), shown([before]));
});

test("a rule replaces the ones that contradict it", () => {
    const filter = new GraphFilter(), kinds = () => filter.rules.map(({ kind, value }) => kind + " " + value);
    filter.add({ kind: "around", value: "Lamp$0" });
    filter.add({ kind: "around", value: "Lamp$1" });
    assert.deepStrictEqual(kinds(), ["around Lamp$1"]);
    filter.add({ kind: "sig", value: "Lamp" });
    filter.add({ kind: "relation", value: "rooms" });
    filter.add({ kind: "onlyRelation", value: "rooms" });
    assert.deepStrictEqual(kinds(), ["sig Lamp", "onlyRelation rooms"]);
    filter.remove({ kind: "sig", value: "Lamp" });
    assert.deepStrictEqual(kinds(), ["onlyRelation rooms"]);
});

test("a graph with an error stays", () => {
    assert.deepStrictEqual(shown([before], ["atom", "Room$0"]).length, 1);
    const filter = new GraphFilter([{ kind: "atom", value: "Room$0" }]);
    assert.deepStrictEqual(filter.apply([{ error: "too large" }]), [{ error: "too large" }]);
});
