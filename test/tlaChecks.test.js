const test = require("node:test"), assert = require("node:assert");
const { checkOfModel, checkOfRandomTraces, checkOfTlaReachability, checkOfTlaClosure, definitionsWithoutParameters, tlaResultOf } =
    require("../out/test/tla/tlaChecks.js");

const lamp = { module: "Lamp", configurationFile: "/models/Lamp.cfg" };

test("the checks of a TLA+ model are commands of the program", () => {
    const parameters = [checkOfModel(lamp), checkOfRandomTraces(lamp), checkOfTlaReachability(lamp, "IsOff"), checkOfTlaClosure(lamp)]
        .map(check => check.parameters.join(" "));
    assert.deepStrictEqual(parameters, ["exec -c /models/Lamp.cfg", "simulate -c /models/Lamp.cfg",
        "reach -p IsOff -c /models/Lamp.cfg", "closure -c /models/Lamp.cfg"]);
});

test("the predicates to reach are the definitions without parameters", () => {
    const text = "VARIABLE on\nIsOff == ~on\nTurn(v) == on' = v\nf[i \\in {1}] == i\nIsOn\n  == on";
    const names = [["on", 13], ["IsOff", 12], ["Turn", 12], ["f", 12], ["IsOn", 12]].map(([name, kind]) =>
        ({ name, kind, offset: text.search(new RegExp(`\\b${name}\\b`)) }));
    assert.deepStrictEqual(definitionsWithoutParameters(text, names), ["IsOff", "IsOn"]);
});

test("the number of states is part of the text, not of the states", () => {
    const states = "State 0\n  status = \"off\"\nState 1\n  status = \"on\"";
    const verdict = "NeverOn is false in the last of these states:";
    assert.deepStrictEqual(tlaResultOf({ exitCode: 2, output: `${verdict}\n${states}\nThe search stopped here, after 2 different states.\n`, errors: "" }),
        { outcome: "counterexample", text: `${verdict}\nThe search stopped here, after 2 different states.`, states });
});

test("a result without a counterexample says so once", () => {
    const text = output => tlaResultOf({ exitCode: 0, output, errors: "" }).text;
    assert.strictEqual(text("8 different states, at most 5 on a shortest path from a first state.\n"),
        "Alloy finds no counterexample.\n8 different states, at most 5 on a shortest path from a first state.");
    assert.strictEqual(text("No counterexample was found. Traces that were not made can have one.\n"),
        "No counterexample was found. Traces that were not made can have one.");
});

test("an error has its place", () => {
    assert.deepStrictEqual(tlaResultOf({ exitCode: 1, output: "", errors: "Error\n  0. No verdict: Lamp.tla:3:4: The name x is not known\n" }),
        { outcome: "noVerdict", text: "Lamp.tla:3:4: The name x is not known", states: "" });
});
