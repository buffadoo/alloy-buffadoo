const test = require("node:test"), assert = require("node:assert");
const { neighbourLink } = require("../out/test/webview/RunResults.js");

const command = link => ({ result: [{ text: "found" }, ...(link ? [{ text: "it", link }] : [])] });
const runs = [{ commands: [command("XML: c"), command(), command("CORE: x"), command("XML: d")] }, { commands: [command("XML: a")] }];

test("walks over the instances of all runs and skips commands without one", () => {
    assert.strictEqual(neighbourLink(runs, "XML: c", 1), "XML: d");
    assert.strictEqual(neighbourLink(runs, "XML: d", 1), "XML: a");
    assert.strictEqual(neighbourLink(runs, "XML: d", -1), "XML: c");
});

test("stays at the ends and starts at the first instance", () => {
    assert.strictEqual(neighbourLink(runs, "XML: a", 1), undefined);
    assert.strictEqual(neighbourLink(runs, "XML: c", -1), undefined);
    assert.strictEqual(neighbourLink(runs, undefined, 1), "XML: c");
    assert.strictEqual(neighbourLink([], undefined, 1), undefined);
});
