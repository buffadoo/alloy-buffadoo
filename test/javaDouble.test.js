// The numbers of the export dialog, which the page reads and writes as Java does: node --test test/javaDouble.test.js
const test = require("node:test"), assert = require("node:assert");
const { parseJavaDouble, javaDoubleText } = require("../out/test/webview/JavaDouble.js");

test("a number is written as Java writes it", () => {
    assert.strictEqual(javaDoubleText(72), "72.0");
    assert.strictEqual(javaDoubleText(0), "0.0");
    assert.strictEqual(javaDoubleText(-0), "-0.0");
    assert.strictEqual(javaDoubleText(0.5), "0.5");
    assert.strictEqual(javaDoubleText(0.001), "0.001");
    // Java uses the exponent from 10^7 and below 10^-3.
    assert.strictEqual(javaDoubleText(1e7), "1.0E7");
    assert.strictEqual(javaDoubleText(1e-4), "1.0E-4");
});

test("the text of a number is read as Java reads it", () => {
    assert.strictEqual(parseJavaDouble("72"), 72);
    assert.strictEqual(parseJavaDouble(" 0.5 "), 0.5);
    assert.strictEqual(parseJavaDouble(".5"), 0.5);
    assert.strictEqual(parseJavaDouble("1e3"), 1000);
    assert.strictEqual(parseJavaDouble("72d"), 72);
    assert.strictEqual(parseJavaDouble("1f"), 1);
    assert.strictEqual(parseJavaDouble(""), null);
    assert.strictEqual(parseJavaDouble("abc"), null);
    assert.strictEqual(parseJavaDouble("1 2"), null);
    assert.ok(Number.isNaN(parseJavaDouble("NaN")));
    assert.strictEqual(parseJavaDouble("Infinity"), Infinity);
});

test("a number that Java wrote is read again", () => {
    for (const number of [0, 1, 72, 0.001, 1e-4, 1e7, 123456.789])
        assert.strictEqual(parseJavaDouble(javaDoubleText(number)), number);
});
