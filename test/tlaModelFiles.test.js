const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), os = require("os"), path = require("path");
const { isTlaConfiguration, modelFilesOf, modelFilesOfConfiguration } = require("../out/test/tla/tlaModelFiles.js");

/** What use gives for a folder with these files. */
function inFolder(files, use) {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "vet-model-files-"));
    try {
        for (const [name, text] of Object.entries(files))
            fs.writeFileSync(path.join(folder, name), text);
        return use(folder);
    } finally {
        fs.rmSync(folder, { recursive: true });
    }
}

function namesOf(found) {
    return found && [found.moduleFile, found.configurationFile].map(file => path.basename(file));
}

/** The names of the files with which Lamp.tla is checked, in a folder with these files. */
function filesOfLamp(files) {
    return inFolder(files, folder => namesOf(modelFilesOf(path.join(folder, "Lamp.tla"))));
}

const toolbox = { "MC.tla": "---- MODULE MC ----\nEXTENDS Lamp, TLC\n====\n", "MC.cfg": "INIT Init" };

test("a module has the configuration file with its name", () => {
    assert.deepStrictEqual(filesOfLamp({ ...toolbox, "Lamp.cfg": "INIT Init" }), ["Lamp.tla", "Lamp.cfg"]);
});

test("a module without that file has the files of the TLA+ Toolbox", () => {
    assert.deepStrictEqual(filesOfLamp(toolbox), ["MC.tla", "MC.cfg"]);
    assert.deepStrictEqual(filesOfLamp({ ...toolbox, "MC.tla": "EXTENDS TLC,\n  Lamp\n" }), ["MC.tla", "MC.cfg"]);
});

test("the files of the TLA+ Toolbox are not for a module that MC does not extend", () => {
    assert.strictEqual(filesOfLamp({ ...toolbox, "MC.tla": "EXTENDS LampWithButton, TLC\n" }), undefined);
    assert.strictEqual(filesOfLamp({ "MC.tla": toolbox["MC.tla"] }), undefined);
    assert.strictEqual(filesOfLamp({ "MC.cfg": toolbox["MC.cfg"] }), undefined);
});

test("a configuration file belongs to the module with its name", () => {
    inFolder({ "Lamp.tla": "", "Lamp.cfg": "", "Small.cfg": "" }, folder => {
        assert.deepStrictEqual(namesOf(modelFilesOfConfiguration(path.join(folder, "Lamp.cfg"))), ["Lamp.tla", "Lamp.cfg"]);
        assert.strictEqual(modelFilesOfConfiguration(path.join(folder, "Small.cfg")), undefined);
    });
});

test("only a .cfg file in a folder with a module is a configuration file of TLA+", () => {
    const isConfiguration = (files, name) => inFolder(files, folder => isTlaConfiguration(path.join(folder, name)));
    assert.strictEqual(isConfiguration({ "Lamp.tla": "", "Small.cfg": "" }, "Small.cfg"), true);
    assert.strictEqual(isConfiguration({ "setup.cfg": "" }, "setup.cfg"), false);
    assert.strictEqual(isConfiguration({ "Lamp.tla": "" }, "Lamp.tla"), false);
});
