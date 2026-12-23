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
        { id: 0, action: "magicLayout", withoutProjection: true });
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
