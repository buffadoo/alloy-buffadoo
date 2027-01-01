const test = require("node:test"), assert = require("node:assert");
const { InsideChoices } = require("../out/test/visualizer/insideChoices.js");

const view = (file, model) => ({ id: 1, file, model, themeFile: "", mode: "sequence", projection: {} });
const choice = relations => ({ id: 1, action: "drawInside", relations });

const savedChoices = () => {
    const values = new Map();
    return { get: name => values.get(name), update: async (name, value) => void values.set(name, value) };
};

test("a new instance of a model gets the choices that the user made for the model", () => {
    const saved = savedChoices(), choices = new InsideChoices(saved);
    assert.strictEqual(choices.actionBefore(view("1.xml", "Store.als")), undefined);
    choices.noteActionOfUser(choice({ shelves: true }));
    choices.noteActionOfUser(choice({ boxes: false }));
    assert.strictEqual(choices.actionBefore(view("1.xml", "Store.als")), undefined);
    assert.deepStrictEqual(new InsideChoices(saved).actionBefore(view("2.xml", "Store.als")), choice({ shelves: true, boxes: false }));
});

test("the choices for a model do not change another model", () => {
    const choices = new InsideChoices(savedChoices());
    choices.actionBefore(view("1.xml", "Store.als"));
    choices.noteActionOfUser(choice({ shelves: true }));
    choices.noteActionOfUser({ id: 1, action: "showState" });
    assert.strictEqual(choices.actionBefore(view("2.xml", "Office.als")), undefined);
});
