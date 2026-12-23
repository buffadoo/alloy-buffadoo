const test = require("node:test"), assert = require("node:assert");
const { ServerLayout } = require("../out/test/visualizer/serverLayout.js");

test("an export waits until the server has drawn the graphs, and the next one does not wait", async () => {
    const told = [], done = [], drawing = new ServerLayout(isOn => told.push(isOn));
    drawing.noteInstance(false);
    const exported = drawing.doWithDrawing(async () => { done.push("first"); });
    assert.deepStrictEqual([told, done], [[true], []]);
    assert.strictEqual(drawing.completeForExport(), true);
    await exported;
    await drawing.doWithDrawing(async () => { done.push("second"); });
    assert.deepStrictEqual([told, done], [[true], ["first", "second"]]);
    assert.strictEqual(drawing.completeForExport(), false);
});

test("an export in the theme of Java Alloy does not wait", async () => {
    const told = [], done = [], drawing = new ServerLayout(isOn => told.push(isOn));
    drawing.noteInstance(true);
    await drawing.doWithDrawing(async () => { done.push("export"); });
    assert.deepStrictEqual([told, done], [[], ["export"]]);
});
