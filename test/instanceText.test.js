const test = require("node:test"), assert = require("node:assert");
const { mermaidOf, statesText } = require("../out/test/webview/InstanceText.js");

const state = colour => [{ name: "Lamp", tuples: ["Lamp$0"] }, { name: "Lamp.colour", tuples: ["Lamp$0->" + colour] }];
const variable = (added, removed) => ({ name: "Lamp0.colour", added, removed });
const box = (atom, lines, ...parts) => ({ atom, lines, titleLine: 0, parts });
const edge = (from, to, heads) => ({ from, to, relation: "controls", label: "controls", heads });

test("an instance without a trace has all its relations", () => {
    assert.strictEqual(statesText([state("Red$0")], null), "Lamp = {Lamp$0}\nLamp.colour = {Lamp$0->Red$0}");
});

test("a later state has only what its step changes", () => {
    const trace = { states: [[variable([], [])], [variable(["Green0"], ["Red0"])]], predicates: [["switch[Lamp0]"], ["switch[Lamp0]"]], loop: 0, before: 0, after: 1 };
    assert.strictEqual(statesText([state("Red$0"), state("Green$0")], trace), [
        "State 0", "Lamp = {Lamp$0}", "Lamp.colour = {Lamp$0->Red$0}", "",
        "Step 1 to state 1: switch[Lamp0]", "Lamp.colour: removed {Lamp$0->Red$0}, added {Lamp$0->Green$0}", "",
        "After state 1 the trace goes back to state 0: switch[Lamp0]"].join("\n"));
});

test("a step has the text that the model gives its predicate", () => {
    const step = ["switch[Lamp0]", "switch[Lamp1]", "isLit"], texts = ["The user switches the lamp.", "The user switches the lamp.", ""];
    const trace = { states: [[variable([], [])], [variable(["Green0"], ["Red0"])]], predicates: [step, []], stepTexts: [texts, []], loop: 0, before: 0, after: 1 };
    assert.match(statesText([state("Red$0"), state("Green$0")], trace), /Step 1 to state 1: The user switches the lamp\., switch\[Lamp0\], switch\[Lamp1\], isLit\n/);
});

test("a trace of one state says that nothing changes", () => {
    const trace = { states: [[variable([], [])]], predicates: [[]], loop: 0, before: 0, after: 0 };
    assert.match(statesText([state("Red$0")], trace), /\n\nNothing changes after state 0\.$/);
});

test("a graph in Mermaid has the values, the parts and the direction of the arrows", () => {
    assert.strictEqual(mermaidOf({ boxes: [box("Room$0", ["Room0", 'name: "hall"'], box("Lamp$0", ["Lamp0"])), box("Switch$0", ["Switch0"])],
        edges: [edge("Switch$0", "Lamp$0", [false, true]), edge("Lamp$0", "Switch$0", [true, false])] }), [
        "flowchart TD", '  n0["Room0<br/>name: #34;hall#34;"]', '  n1["Lamp0"]', "  n0 -.->|contains| n1", '  n2["Switch0"]',
        '  n2 -->|"controls"| n1', '  n2 -->|"controls"| n1'].join("\n"));
});
