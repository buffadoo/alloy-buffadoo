const test = require("node:test"), assert = require("node:assert");
const { CommandTitles } = require("../out/test/runs/commandTitles.js");

const titles = new CommandTitles(["run p for 3", "run { no A\n  // a } here\n  some A } for 2",
    "check { some A }", "run { some x: A | { x in A } }", 'run { /* { */ a = "//" } -- } end',
    "run { " + "some A and ".repeat(20) + "some A } for 4"]);
const titleOf = title => titles.titleOf(title).title;

test("a command with a name keeps its title", () => {
    assert.deepStrictEqual(titles.titleOf("Run p for 3"), { title: "Run p for 3" });
});

test("a command without a name shows its text and its scope", () => {
    assert.strictEqual(titleOf("Run run$2 for 2"), "Run { no A some A } for 2");
    assert.strictEqual(titleOf("Check check$3 expect 1"), "Check { some A } expect 1");
    assert.strictEqual(titleOf("Run run$4"), "Run { some x: A | { x in A } }");
});

test("comments are left out, and strings are not", () => {
    assert.strictEqual(titleOf("Run run$5"), 'Run { a = "//" }');
});

test("a long text is shortened, and the whole title is kept beside it", () => {
    const { title, fullTitle } = titles.titleOf("Run run$6 for 4");
    assert.match(title, /^Run \{ some A and .*\u2026 \} for 4$/);
    assert.ok(title.length <= 80, title);
    assert.strictEqual(fullTitle, "Run { " + "some A and ".repeat(20) + "some A } for 4");
});

test("a command whose text is not known keeps its title", () => {
    assert.strictEqual(titleOf("Run run$9 for 2"), "Run run$9 for 2");
    assert.strictEqual(new CommandTitles().titleOf("Check check$1").title, "Check check$1");
    assert.strictEqual(new CommandTitles(["run"]).titleOf("Run run$1").title, "Run run$1");
});
