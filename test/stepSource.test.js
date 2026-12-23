const test = require("node:test"), assert = require("node:assert");
const { isUnchanged, notesOfLines, valueText } = require("../out/test/visualizer/stepSource.js");

const source = {
    file: "/hotel.als",
    firstLine: 3,
    text: "pred changeRoom [r: Room] {\n  some assignedRoom - Guest -> r\n  assignedRoom' =\n    Guest -> r and r in Room.(\n      free)\n}",
    parameters: [{ range: [3, 18, 3, 18], tuples: [["Room1"]] }],
    expressions: [
        { range: [4, 8, 4, 19], tuples: [["Guest", "Room0"]] },
        { range: [5, 3, 5, 15], tuples: [["Guest", "Room1"]] },
        { range: [6, 25, 7, 11], tuples: [] }
    ]
};

test("a value is written as in Alloy", () => {
    assert.strictEqual(valueText([]), "none");
    assert.strictEqual(valueText([["Guest", "Room0"]]), "Guest -> Room0");
    assert.strictEqual(valueText([["A"], ["B"]]), "A + B");
    assert.strictEqual(valueText(["A", "B", "C", "D", "E", "F"].map(name => [name])), "A + B + C + D + 2 more");
});

test("each line has the values of its parameters and expressions", () => {
    assert.deepStrictEqual([...notesOfLines(source)], [
        [2, ["r = Room1"]], [3, ["assignedRoom = Guest -> Room0"]], [4, ["assignedRoom' = Guest -> Room1"]], [6, ["Room.( free) = none"]]]);
});

test("the same expression has its value once on a line", () => {
    const twice = { ...source, parameters: [], expressions: [source.expressions[0], source.expressions[0]] };
    assert.deepStrictEqual([...notesOfLines(twice).values()], [["assignedRoom = Guest -> Room0"]]);
});

test("a changed file does not have the text of the predicate any more", () => {
    const file = "sig Room {}\n\n" + source.text + "\nrun changeRoom\n";
    assert.ok(isUnchanged(source, file));
    assert.ok(isUnchanged(source, file.replaceAll("\n", "\r\n")));
    assert.ok(!isUnchanged(source, "\n" + file));
    assert.ok(!isUnchanged(source, file.replace("free", "used")));
    assert.ok(!isUnchanged({ ...source, text: "" }, file));
});
