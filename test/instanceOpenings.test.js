const test = require("node:test"), assert = require("node:assert");
const { InstanceOpenings } = require("../out/test/visualizer/instanceOpenings.js");

test("opens one instance at a time, and after it only the last one that was asked for", () => {
    const opened = [], openings = new InstanceOpenings(link => opened.push(link));
    for (const link of ["a", "b", "c"])
        openings.request(link);
    assert.deepStrictEqual(opened, ["a"]);
    assert.strictEqual(openings.complete(), false);
    assert.deepStrictEqual(opened, ["a", "c"]);
    assert.strictEqual(openings.complete(), true);
    openings.request("d");
    assert.deepStrictEqual(opened, ["a", "c", "d"]);
});
