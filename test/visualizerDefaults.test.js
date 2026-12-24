const test = require("node:test"), assert = require("node:assert");
const { VisualizerDefaults } = require("../out/test/visualizer/visualizerDefaults.js");

const view = (file, projection = {}) => ({ id: 0, file, themeFile: "", mode: "viz", projection });

test("each projection choice is made once", () => {
    const defaults = new VisualizerDefaults(), off = { lightColors: false, showsSigs: false };
    assert.strictEqual(defaults.actionBefore(view("a", off)).action, "lightColors");
    assert.strictEqual(defaults.actionBefore(view("a", off)).action, "showSigs");
    assert.strictEqual(defaults.actionBefore(view("a", off)), undefined);
});

test("an opened instance gets the Magic Layout, unless the user changed the theme", () => {
    const defaults = new VisualizerDefaults();
    defaults.expectInstance();
    assert.deepStrictEqual(defaults.actionBefore(view("a", { changesOnly: true })),
        { id: 0, action: "magicLayout", withoutProjection: true, withEnumerationValues: true });
    assert.strictEqual(defaults.actionBefore(view("a")), undefined);
    defaults.noteActionOfUser("themeClick");
    defaults.expectInstance();
    assert.strictEqual(defaults.actionBefore(view("b")), undefined);
});

test("a new instance starts at its first step, and an instance that is shown keeps its step", () => {
    const defaults = new VisualizerDefaults(), atStep = before => ({ ...view("a", { changesOnly: true }), variables: { before } });
    defaults.expectInstance();
    assert.deepStrictEqual(defaults.actionBefore(atStep(2)), { id: 0, action: "showState", state: 0 });
    assert.strictEqual(defaults.actionBefore(atStep(0)).action, "magicLayout");
    defaults.expectInstance();
    assert.strictEqual(defaults.actionBefore(atStep(2)), undefined);
});

test("the server opens an instance with all the choices at once, and each projection choice once", () => {
    const defaults = new VisualizerDefaults(), layout = { action: "layout", on: false };
    const magicLayout = { action: "magicLayout", withoutProjectionOfTrace: true, withEnumerationValues: true };
    const choices = ["orderedStates", "lightColors", "showSigs", "predicateChangesOnly", "changesOnly"].map(action => ({ action, on: true }));
    assert.deepStrictEqual(defaults.requestedInstance("XML: a", true), { link: "XML: a", state: 0, actions: [layout, ...choices, magicLayout] });
    assert.strictEqual(defaults.actionBefore(view("a", { changesOnly: false })), undefined);
    assert.deepStrictEqual(defaults.requestedInstance("XML: a", true), { link: "XML: a", actions: [layout] });
    assert.deepStrictEqual(defaults.requestedInstance("XML: b", true), { link: "XML: b", state: 0, actions: [layout, magicLayout] });
    defaults.noteActionOfUser("themeClick");
    assert.deepStrictEqual(defaults.requestedInstance("XML: b", false), { link: "XML: b", state: 0, actions: [{ action: "layout", on: true }] });
});
