const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), os = require("os"), path = require("path");
const { modelFilesOf } = require("../out/test/tla/tlaModelFiles.js");

/** The names of the files with which Lamp.tla is checked, in a folder with these files. */
function filesOfLamp(files) {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "vet-model-files-"));
    try {
        for (const [name, text] of Object.entries(files))
            fs.writeFileSync(path.join(folder, name), text);
        const found = modelFilesOf(path.join(folder, "Lamp.tla"));
        return found && [found.moduleFile, found.configurationFile].map(file => path.relative(folder, file));
    } finally {
        fs.rmSync(folder, { recursive: true });
    }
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
