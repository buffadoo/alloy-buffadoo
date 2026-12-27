const test = require("node:test"), assert = require("node:assert");
const { checkOfModel, checkOfRandomTraces, checkOfTlaReachability, checkOfTlaClosure, definitionsWithoutParameters, tlaResultsOf } =
    require("../out/test/tla/tlaChecks.js");
const { RunHistory } = require("../out/test/runs/runHistory.js");

const lamp = { module: "Lamp", configurationFile: "/models/Lamp.cfg" };

test("the checks of a TLA+ model are commands of the program", () => {
    const parameters = [checkOfModel(lamp), checkOfRandomTraces(lamp), checkOfTlaReachability(lamp, "IsOff"), checkOfTlaClosure(lamp)]
        .map(check => check.parameters.join(" "));
    assert.deepStrictEqual(parameters, ["exec --json -c /models/Lamp.cfg", "simulate --json -c /models/Lamp.cfg",
        "reach -p IsOff --json -c /models/Lamp.cfg", "closure --json -c /models/Lamp.cfg"]);
});

test("the predicates to reach are the definitions without parameters", () => {
    const text = "VARIABLE on\nIsOff == ~on\nTurn(v) == on' = v\nf[i \\in {1}] == i\nIsOn\n  == on";
    const names = [["on", 13], ["IsOff", 12], ["Turn", 12], ["f", 12], ["IsOn", 12]].map(([name, kind]) =>
        ({ name, kind, offset: text.search(new RegExp(`\\b${name}\\b`)) }));
    assert.deepStrictEqual(definitionsWithoutParameters(text, names), ["IsOff", "IsOn"]);
});

const states = "State 0\n  status = \"off\"\nState 1\n  status = \"on\"";
const verdict = more => ({ introduction: "", states: "", summary: "", ...more, formulas: more.formulas.map(([name, outcome, text]) => ({ name, outcome, text })) });
const resultsOf = (exitCode, more, end) => tlaResultsOf({ exitCode, output: JSON.stringify(verdict(more)), errors: "", ...end });

test("the counterexample is with the formula that it makes false", () => {
    const { results, notes } = resultsOf(2, {
        formulas: [["NeverOn", "counterexample", "NeverOn is false in the last of these states:\n"], ["Deadlock", "notFinished", "Stopped at the first counterexample.\n"]],
        states: states + "\n", summary: "The search stopped here, after 2 different states.\n"
    }, { traceFile: "/tmp/trace.xml" });
    assert.deepStrictEqual(results, [
        { formula: "NeverOn", outcome: "counterexample", text: "NeverOn is false in the last of these states:", states, traceFile: "/tmp/trace.xml" },
        { formula: "Deadlock", outcome: "stopped", text: "Stopped at the first counterexample.", states: "" }]);
    assert.deepStrictEqual(notes, ["The search stopped here, after 2 different states."]);
});

test("an error in the model has the states before it", () => {
    const { results } = resultsOf(2, { formulas: [["Evaluation of the model", "error", "Lamp.tla:5:1: No value\n"]], states: states + "\n" }, { traceFile: "/tmp/trace.xml" });
    assert.deepStrictEqual(results, [{ formula: "Evaluation of the model", outcome: "error", text: "Lamp.tla:5:1: No value", states, traceFile: "/tmp/trace.xml" }]);
});

test("a run says first what is not checked, and last the warnings", () => {
    const { notes } = resultsOf(0, { formulas: [["Small", "noCounterexample", ""]], introduction: "Traces that were not made can have one.\n", summary: "8 traces.\n" },
        { errors: "Warning\n  0. SYMMETRY is not used.\n" });
    assert.deepStrictEqual(notes, ["Traces that were not made can have one.", "8 traces.", "Warning: SYMMETRY is not used."]);
});

test("a model without a counterexample has a card with an example", () => {
    const { results } = resultsOf(0, { formulas: [["Small", "noCounterexample", "Small has no counterexample.\n"]] }, { exampleFile: "/tmp/example.xml" });
    assert.deepStrictEqual(results.map(({ outcome, traceFile }) => [outcome, traceFile]), [["noCounterexample", undefined], ["example", "/tmp/example.xml"]]);
    assert.deepStrictEqual([checkOfModel(lamp), checkOfRandomTraces(lamp), checkOfTlaClosure(lamp)].map(check => !!check.writesExample), [true, true, false]);
});

test("the text that a model prints is not a part of the verdict", () => {
    const output = '"a"\n{"b"}\n' + JSON.stringify(verdict({ formulas: [], summary: "1 different states.\n" })) + "\n";
    const results = tlaResultsOf({ exitCode: 0, output, errors: "" });
    assert.deepStrictEqual(results, { results: [], notes: ["1 different states."], printed: '"a"\n{"b"}' });
    assert.strictEqual(tlaResultsOf({ exitCode: 1, output: "7\n", errors: "Error\n  0. No verdict: x\n" }).printed, "7");
    const history = new RunHistory();
    history.startTraceCheck("Check Lamp");
    history.completeTraceCheck(results, true);
    assert.deepStrictEqual([history.runs[0].title, history.runs[0].printed], ["Check Lamp", '"a"\n{"b"}']);
});

test("an error has its place", () => {
    assert.deepStrictEqual(tlaResultsOf({ exitCode: 1, output: "", errors: "Error\n  0. No verdict: Lamp.tla:3:4: The name x is not known\n" }),
        { results: [{ outcome: "noVerdict", text: "Lamp.tla:3:4: The name x is not known", states: "" }], notes: [] });
});

test("a stopped check has one card", () => {
    assert.deepStrictEqual(tlaResultsOf({ exitCode: null, output: "", errors: "" }), { results: [{ outcome: "stopped", text: "", states: "" }], notes: [] });
});

test("a run has a card for each formula, and the title of the check", () => {
    const history = new RunHistory();
    history.startTraceCheck("Check Lamp", "Exploring all states...");
    history.completeTraceCheck(resultsOf(2, { formulas: [["NeverOn", "counterexample", "No."], ["Deadlock", "notFinished", ""]], states },
        { traceFile: "/tmp/trace.xml" }), true);
    const [run] = history.runs;
    assert.strictEqual(run.title, "Check Lamp");
    assert.deepStrictEqual(run.commands.map(({ title, outcome }) => [title, outcome]), [["NeverOn", "counterexample"], ["Deadlock", "stopped"]]);
    assert.strictEqual(history.latestInstance, "XML: /tmp/trace.xml");
    assert.strictEqual(history.isRunning, false);
});
