// The values that stay after a trace: node --test test/lastingValues.test.js
const test = require("node:test"), assert = require("node:assert");
const { lastingValues } = require("../out/test/webview/LastingValues.js");

function field(name, values, added = [], removed = []) {
    const [atom, fieldName] = name.split(".");
    return { name, isSig: false, atom, field: fieldName, values, added, removed };
}
const sig = (name, values, added = [], removed = []) => ({ name, isSig: true, atom: "", field: "", values, added, removed });

test("gives the step that set a value", () => {
    const states = [[field("Display.button", [])], [field("Display.button", ["Join"], ["Join"])], [field("Display.button", ["Join"])]];
    assert.deepStrictEqual(lastingValues(states), [{ atom: "Display", field: "button", value: "Join", before: 0, wasEmpty: true }]);
});

test("leaves out a value that was cleared or was there from the start", () => {
    const states = [[field("Display.button", []), field("Lamp.power", ["On"])],
                    [field("Display.button", ["Join"], ["Join"]), field("Lamp.power", ["On"])],
                    [field("Display.button", [], [], ["Join"]), field("Lamp.power", ["On"])]];
    assert.deepStrictEqual(lastingValues(states), []);
});

test("gives the last step that set a value again, and whether the field had a value at the start", () => {
    const states = [[field("Lamp.mode", ["Off"])], [field("Lamp.mode", ["On"], ["On"], ["Off"])],
                    [field("Lamp.mode", ["Off"], ["Off"], ["On"])]];
    assert.deepStrictEqual(lastingValues(states), [{ atom: "Lamp", field: "mode", value: "Off", before: 1, wasEmpty: false }]);
});

test("gives the sets that an atom got into, but not the sig of a new atom", () => {
    const states = [[sig("Light", []), sig("Active", [])], [sig("Light", ["Light0"], ["Light0"]), sig("Active", ["Light0"], ["Light0"])]];
    assert.deepStrictEqual(lastingValues(states), [{ atom: "Light0", field: "Active", value: "yes", before: 0, wasEmpty: true }]);
});
