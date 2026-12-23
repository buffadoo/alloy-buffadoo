const test = require("node:test"), assert = require("node:assert");
const { InstanceQueue } = require("../out/test/visualizer/instanceQueue.js");

test("opens one instance at a time, and after it only the last one that was asked for", () => {
    const opened = [], queue = new InstanceQueue(link => opened.push(link));
    for (const link of ["a", "b", "c"])
        queue.request(link);
    assert.deepStrictEqual(opened, ["a"]);
    assert.strictEqual(queue.complete(), false);
    assert.deepStrictEqual(opened, ["a", "c"]);
    assert.strictEqual(queue.complete(), true);
    queue.request("d");
    assert.deepStrictEqual(opened, ["a", "c", "d"]);
});
