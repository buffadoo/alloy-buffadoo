const test = require("node:test"), assert = require("node:assert");
const { labelFromHtml } = require("../out/test/parseTree/parseTreeLabel.js");

test("bold text is highlighted, and entities are characters", () => {
    assert.deepStrictEqual(labelFromHtml("<b>sig</b> A &lt;: <i>B</i> &#39;x&apos; &amp;"),
        { label: "sig A <: B 'x' &", highlights: [[0, 3]] });
    assert.deepStrictEqual(labelFromHtml("a < b & c"), { label: "a < b & c", highlights: [] });
});
