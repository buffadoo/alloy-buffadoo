const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), os = require("os"), path = require("path");
const { ModelNames } = require("../out/test/traceChecks/modelNames.js");
const { checkOfRefinement, checkOfReachability, checkOfClosure } = require("../out/test/traceChecks/traceCheck.js");
const { resultOf } = require("../out/test/traceChecks/traceCheckResult.js");
const { TraceCheckProgram } = require("../out/test/traceChecks/traceCheckProgram.js");
const { RunHistory } = require("../out/test/runs/runHistory.js");

const kinds = { sig: 5, pred: 17, fun: 12 };

test("the names are those that a trace check can use", () => {
    const text = `one sig Room {}
sig Book { var place: Room }
pred open { some Book }
pred lend[b: Book] { some b.place }
pred give (b: Book) { some b.place }
fun first: Room { Room }`;
    const at = (kind, name) => ({ name, kind: kinds[kind], offset: text.search(new RegExp(`\\b${name}\\b`)) });
    const names = new ModelNames(text, [at("sig", "Room"), at("sig", "Book"),
        at("pred", "open"), at("pred", "lend"), at("pred", "give"), at("fun", "first"), { name: "$$Default", kind: kinds.pred, offset: 0 },
        { name: "run$1", kind: kinds.pred, offset: 0 }],
        ["Book.place"]);
    assert.deepStrictEqual(names.predicates, ["open"]);
    assert.deepStrictEqual(names.variables, ["Book.place"]);
});

test("the program lists the variables of the model and of the files that it opens", async () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "alloy-test-")), script = path.join(folder, "alloy");
    fs.writeFileSync(script, `#!/bin/sh\n[ "$1 $2" = "variables library.als" ] && printf 'lamp\\nbooks/Book.place\\n'\n`, { mode: 0o755 });
    const program = new TraceCheckProgram(script, "/tools");
    assert.deepStrictEqual(await program.listVariables("library.als"), ["lamp", "books/Book.place"]);
    await assert.rejects(program.listVariables("modelWithError.als"));
    fs.rmSync(folder, { recursive: true });
});

test("the choices become the parameters of the program", () => {
    assert.deepStrictEqual(checkOfRefinement({ concrete: "Late", abstract: "Planned", hidden: ["plan", "Book.place"], comparesEachState: false, scope: "3 but 2 Book" }), {
        title: "Late refines Planned hiding plan, Book.place for 3 but 2 Book",
        parameters: ["refine", "-c", "Late", "-a", "Planned", "-h", "plan,Book.place", "-r", "-s", "3 but 2 Book"], writesTrace: true });
    assert.deepStrictEqual(checkOfRefinement({ concrete: "Late", abstract: "Planned", hidden: [], comparesEachState: true, scope: "" }),
        { title: "Late refines Planned state by state", parameters: ["refine", "-c", "Late", "-a", "Planned"], writesTrace: true });
    assert.deepStrictEqual(checkOfReachability({ predicate: "off", within: "", scope: "" }),
        { title: "off stays reachable", parameters: ["reach", "-p", "off"] });
    assert.deepStrictEqual(checkOfClosure({ fairness: "returns", within: "", scope: "" }),
        { title: "returns is machine-closed", parameters: ["closure", "-f", "returns"] });
    assert.deepStrictEqual(checkOfClosure({ fairness: "returns", within: "off", scope: "3" }),
        { title: "returns is machine-closed within off for 3", parameters: ["closure", "-f", "returns", "-w", "off", "-s", "3"] });
});

test("the exit code gives the outcome", () => {
    assert.deepStrictEqual(resultOf({ exitCode: 0, output: "Alloy finds no counterexample.\n", errors: "" }), { outcome: "noCounterexample", text: "Alloy finds no counterexample.", states: "" });
    assert.deepStrictEqual(resultOf({ exitCode: 2, output: "Alloy finds a counterexample:\nState 0\n  x = {}\n", errors: "" }),
        { outcome: "counterexample", text: "Alloy finds a counterexample:", states: "State 0\n  x = {}" });
    assert.strictEqual(resultOf({ exitCode: 0, output: "Alloy finds no counterexample.\n", errors: "Warning\n  0. Snapshot can have 4 values.\n" }).text,
        "Alloy finds no counterexample.\nWarning: Snapshot can have 4 values.");
    assert.deepStrictEqual(resultOf({ exitCode: 1, output: "", errors: "Error\n  0. No verdict: There is no predicate p\n" }),
        { outcome: "noVerdict", text: "There is no predicate p", states: "" });
    assert.strictEqual(resultOf({ exitCode: null, output: "", errors: "" }).outcome, "stopped");
});

test("a counterexample with a trace has the step that is not allowed", () => {
    const end = { exitCode: 2, errors: "", traceFile: "/traces/1.xml" };
    assert.deepStrictEqual(resultOf({ ...end, output: "Coarse does not allow step 3 of this trace of Detailed.\n" }).forbiddenStep,
        { predicate: "Coarse", before: 2 });
    const history = new RunHistory();
    history.startTraceCheck("Detailed refines Coarse");
    history.completeTraceCheck(resultOf({ ...end, output: "Coarse does not allow the state in which this trace of Detailed starts.\n" }));
    const [card] = history.runs[0].commands;
    assert.strictEqual(card.forbiddenStep, undefined);
    assert.deepStrictEqual(history.instanceLinks, ["XML: /traces/1.xml"]);
    assert.strictEqual(history.latestInstance, "XML: /traces/1.xml");
});

test("the program writes the trace to a file that stays until the end", async () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "alloy-test-")), script = path.join(folder, "alloy");
    fs.writeFileSync(script, `#!/bin/sh\n[ "$2" = "--trace" ] && echo trace > "$3"\nexit 2\n`, { mode: 0o755 });
    const program = new TraceCheckProgram(script, "/tools"), check = { title: "", parameters: ["refine"] };
    const { traceFile } = await program.run({ ...check, writesTrace: true }, "a.als");
    assert.strictEqual(fs.readFileSync(traceFile, "utf8"), "trace\n");
    assert.strictEqual((await program.run(check, "a.als")).traceFile, undefined);
    await program.dispose();
    assert.strictEqual(fs.existsSync(traceFile), false);
    fs.rmSync(folder, { recursive: true });
});

test("a trace check is a run of one card", () => {
    const history = new RunHistory();
    history.startTraceCheck("a refines b");
    assert.strictEqual(history.isRunning, true);
    history.completeTraceCheck({ outcome: "counterexample", text: "Alloy finds a counterexample:", states: "State 0" });
    const [{ running, commands: [card] }] = history.runs;
    assert.strictEqual(running, false);
    assert.deepStrictEqual([card.title, card.outcome, card.states, card.activity], ["a refines b", "counterexample", "State 0", ""]);
});

test("a stop ends the program and what it started, and removes its folder", async () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "alloy-test-")), notes = path.join(folder, "notes");
    const script = path.join(folder, "alloy");
    fs.writeFileSync(script, `#!/bin/sh\nsleep 60 &\necho "$! $TMPDIR $ALLOY_MCRL2_BIN" > "$2"\nwait\n`, { mode: 0o755 });
    delete process.env.ALLOY_MCRL2_BIN;
    const program = new TraceCheckProgram(script, "/tools");
    const end = program.run({ title: "", parameters: ["reach"] }, notes);
    while (!fs.existsSync(notes) || !fs.readFileSync(notes, "utf8").endsWith("\n"))
        await new Promise(resolve => setTimeout(resolve, 20));
    assert.strictEqual(program.isRunning, true);
    program.stop();
    assert.strictEqual((await end).exitCode, null);
    const [started, workFolder, tools] = fs.readFileSync(notes, "utf8").trim().split(" ");
    // The system can list a stopped process for a moment. This one would run for 60 seconds.
    const isListed = () => { try { return process.kill(Number(started), 0); } catch { return false; } };
    for (let i = 0; i < 250 && isListed(); i++)
        await new Promise(resolve => setTimeout(resolve, 20));
    assert.strictEqual(isListed(), false);
    assert.strictEqual(fs.existsSync(workFolder), false);
    assert.strictEqual(tools, "/tools");
    assert.strictEqual(program.isRunning, false);
    fs.rmSync(folder, { recursive: true });
});

test("a program that is not there gives no verdict", async () => {
    const end = await new TraceCheckProgram("/no/alloy", "/tools").run({ title: "", parameters: [] }, "a.als");
    assert.strictEqual(resultOf(end).outcome, "noVerdict");
});
