const test = require("node:test"), assert = require("node:assert");
const { panesWithChangedRows } = require("../out/test/webview/ChangedRows.js");

const pane = (...tables) => ({ text: tables.map(lines => lines.join("\n") + "\n").join("\n"), wrap: false, highlights: [] });
const marked = ({ text, highlights }) => highlights.map(([start, end]) => text.slice(start, end));
const room = ["┌──────┐", "│Room  │", "├──────┤", "│Room⁰ │", "└──────┘"];
const lamp = (...rows) => ["┌─────┬──────┐", "│Lamp │colour│", ...rows.flatMap(row => ["├─────┼──────┤", row]), "└─────┴──────┘"];
const atoms = (...names) => ["┌" + "─".repeat(20) + "┐⁻¹", "│Key│" + names.join("│") + "│  ", "└" + "─".repeat(20) + "┘  "];

test("only the changed row stays, with its old value before the step", () => {
    const [before, after] = panesWithChangedRows([
        pane(room, lamp("│Lamp⁰│Red   │", "│Lamp¹│Red   │")), pane(room, lamp("│Lamp⁰│Red   │", "│Lamp¹│Green │"))]);
    assert.strictEqual(before.text, pane(lamp("│Lamp¹│Red   │")).text);
    assert.strictEqual(after.text, pane(lamp("│Lamp¹│Green │")).text);
    assert.deepStrictEqual([marked(before), marked(after)], [[], ["│Lamp¹│Green │"]]);
});

test("a removed row leaves the header after the step", () => {
    const [before, after] = panesWithChangedRows([pane(lamp("│Lamp⁰│Red   │")), pane(lamp())]);
    assert.strictEqual(before.text, pane(lamp("│Lamp⁰│Red   │")).text);
    assert.strictEqual(after.text, pane(lamp()).text);
    assert.deepStrictEqual(marked(after), []);
});

test("a row of several lines stays whole", () => {
    const [, after] = panesWithChangedRows([pane(lamp("│Lamp⁰│Red   │")), pane(lamp("│Lamp⁰│Red   │\n│     ├──────┤\n│     │Green │"))]);
    assert.deepStrictEqual(marked(after), ["│Lamp⁰│Red   │\n│     ├──────┤\n│     │Green │"]);
});

test("a row in a wider column is not a change", () => {
    const wide = ["┌─────┬────────┐", "│Lamp │colour  │", "├─────┼────────┤", "│Lamp⁰│Red     │", "├─────┼────────┤", "│Lamp¹│DarkBlue│", "└─────┴────────┘"];
    const [before, after] = panesWithChangedRows([pane(lamp("│Lamp⁰│Red   │", "│Lamp¹│Red   │")), pane(wide)]);
    assert.ok(!before.text.includes("Lamp⁰") && !after.text.includes("Lamp⁰"));
    assert.deepStrictEqual(marked(after), ["│Lamp¹│DarkBlue│"]);
});

test("atoms on one line are marked together, and a table of one state is shown", () => {
    const [before, after] = panesWithChangedRows([pane(room, atoms("Key⁰")), pane(room, atoms("Key⁰", "Key¹"), lamp("│Lamp⁰│Red   │"))]);
    assert.strictEqual(before.text, pane(atoms("Key⁰")).text);
    assert.deepStrictEqual(marked(after), ["│Key│Key⁰│Key¹│  ", "│Lamp │colour│", "│Lamp⁰│Red   │"]);
});

test("without a change, and without a trace, everything stays", () => {
    const same = [pane(room, lamp("│Lamp⁰│Red   │")), pane(room, lamp("│Lamp⁰│Red   │"))];
    assert.strictEqual(panesWithChangedRows(same), same);
    const one = [pane(room)];
    assert.strictEqual(panesWithChangedRows(one), one);
});
