const test = require("node:test"), assert = require("node:assert");
const { RunHistory } = require("../out/test/runs/runHistory.js");

const output = (messageType, message, more) =>
    ({ messageType, message, bold: false, replaceLast: false, lineBreak: true, ...more });
const link = "XML: /tmp/0.cnf.xml";
const execution = title => [
    output(1, `Executing "${title}"\n`, { bold: true }),
    output(1, "   Solver=minisat Bitwidth=4\n   Generating CNF...\n"),
    output(1, "   113 vars. 168 clauses. 1ms.\n   Solving...\n")];
const completed = output(3, "");

function historyOf(...outputs) {
    const history = new RunHistory();
    outputs.flat().forEach(message => history.add(message));
    return history;
}

test("an instance has its outcome, link and details", () => {
    const history = historyOf(output(1, "Starting the solver...\n\n"), execution("Run a"),
        output(1, "   Writing the XML file..."),
        output(2, "   Instance found. Predicate is consistent. ", { link, bold: true, replaceLast: true }), output(2, "1ms.\n\n"), completed);
    const [command] = history.runs[0].commands;
    assert.strictEqual(command.title, "Run a");
    assert.strictEqual(command.outcome, "instance");
    assert.deepStrictEqual(command.details, ["Solver=minisat Bitwidth=4", "113 vars. 168 clauses. 1ms."]);
    assert.strictEqual(command.result[0].link, link);
    assert.strictEqual(history.latestInstance, link);
    assert.strictEqual(history.isRunning, false);
});

test("the activity shows until there is a result", () => {
    const history = historyOf(execution("Run a"));
    assert.strictEqual(history.runs[0].commands[0].activity, "Solving...");
    assert.strictEqual(history.isRunning, true);
});

test("a result against the expectation is marked", () => {
    const history = historyOf(execution("Check a"),
        output(2, "   Counterexample found. Assertion is invalid, contrary to expectation. ", { link }), completed);
    assert.strictEqual(history.runs[0].commands[0].outcome, "counterexample");
    assert.strictEqual(history.runs[0].commands[0].unexpected, true);
});

test("the summary of all commands adds nothing", () => {
    const history = historyOf(execution("Run a"), output(2, "   No instance found. Predicate may be inconsistent. "),
        execution("Check b"), output(2, "   No counterexample found. Assertion may be valid. "),
        output(1, "2 commands were executed. The results are:\n", { bold: true }), output(1, "   #1: "),
        output(2, "Instance found. ", { link }), output(1, "a is consistent.\n"), completed);
    assert.deepStrictEqual(history.runs[0].commands.map(command => command.outcome), ["noInstance", "noCounterexample"]);
    assert.deepStrictEqual(history.runs[0].commands.map(command => command.result.length), [1, 1]);
});

test("a message about numbers belongs to the result, and the summary does not repeat it", () => {
    const message = "This answer can depend on a calculation whose result is not one of the numbers -8 to 7.";
    const history = historyOf(execution("Check a"), output(2, "   No counterexample found. Assertion may be valid. "), output(2, "1ms.\n\n"),
        output(2, "   " + message + "\n\n"), output(1, "2 commands were executed. The results are:\n", { bold: true }),
        output(1, "      " + message + "\n"), completed);
    const [{ outcome, result }] = history.runs[0].commands;
    assert.strictEqual(outcome, "noCounterexample");
    assert.strictEqual(result.map(part => part.text.trim()).join(" "), "No counterexample found. Assertion may be valid. 1ms. " + message);
    assert.deepStrictEqual(history.runs[0].notes, []);
});

test("errors, a failure and a stop are notes", () => {
    const notes = (...outputs) => historyOf(...outputs).runs[0].notes;
    assert.deepStrictEqual(notes(output(4, "Bad\n"), output(2, "There were errors/warnings!"), completed), ["Bad", "There were errors/warnings!"]);
    assert.deepStrictEqual(notes(execution("Run a"), output(3, "failure")), ["The run failed."]);
    assert.strictEqual(historyOf(execution("Run a"), output(3, "Stopped")).runs[0].commands[0].outcome, "stopped");
});

test("an unsat core has a link, and is not the latest instance", () => {
    const history = historyOf(execution("Run a"), output(2, "   No instance found. Predicate may be inconsistent. 1ms.\n   "),
        output(2, "core", { link: "CORE: /tmp/0.core" }), output(2, " contains 2 top-level formulas. 1ms.\n\n"), completed);
    assert.strictEqual(history.runs[0].commands[0].result.map(part => part.text).join("").trim(),
        "No instance found. Predicate may be inconsistent. 1ms. core contains 2 top-level formulas. 1ms.");
    assert.strictEqual(history.latestInstance, undefined);
});

test("a metamodel gets a card, and a new run comes first", () => {
    const history = historyOf(execution("Run a"), completed, output(2, "Metamodel", { link }), output(2, " successfully generated.\n\n"), completed);
    assert.deepStrictEqual(history.runs.map(run => run.number), [2, 1]);
    assert.strictEqual(history.runs[0].commands[0].title, "Metamodel");
    history.clear();
    assert.strictEqual(history.runs.length, 0);
});

test("the instance of the last run takes the place of the shown one", () => {
    const history = new RunHistory(), linkOf = name => "XML: /tmp/" + name;
    const check = results => {
        history.startTraceCheck("Check Lamp");
        history.completeTraceCheck({ notes: [], results: results.map(([formula, outcome, traceFile]) => ({ formula, outcome, traceFile, text: "", states: "" })) }, true);
    };
    check([["Small", "counterexample", "/tmp/1"], ["Other", "counterexample", "/tmp/2"]]);
    check([["Small", "counterexample", "/tmp/3"], ["Other", "counterexample", "/tmp/4"]]);
    assert.deepStrictEqual([linkOf(2), linkOf(1), undefined].map(link => history.linkAfter(link)), [linkOf(4), linkOf(3), linkOf(3)]);
    check([["Example", "example", "/tmp/5"], ["Evaluation of the model", "error", "/tmp/6"]]);
    assert.strictEqual(history.linkAfter(linkOf(3)), linkOf(6));
    check([["Small", "noCounterexample", undefined]]);
    assert.strictEqual(history.linkAfter(linkOf(6)), undefined);
});
