const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), os = require("os"), path = require("path");
const { JavaAlloy } = require("../out/test/server/javaAlloy.js");

const wait = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds));

// Runs the action with a program java that is the given shell script, and gives the reported errors.
async function errorsOf(script, action) {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "java-")), previous = process.env.PATH, errors = [];
    fs.writeFileSync(path.join(folder, "java"), "#!/bin/sh\n" + script, { mode: 0o755 });
    process.env.PATH = folder + path.delimiter + previous;
    try {
        await action(new JavaAlloy("alloy.jar", message => errors.push(message)));
    } finally {
        process.env.PATH = previous;
    }
    return errors;
}

test("an error of Java Alloy is reported with its last line", { skip: process.platform === "win32" }, async () => {
    const errors = await errorsOf("echo first >&2; echo Unable to access jarfile $2 >&2; exit 1", async java => {
        java.openEditor("hotel.als");
        await wait(1000);
    });
    assert.deepStrictEqual(errors, ["Java Alloy stopped with exit code 1. Unable to access jarfile alloy.jar"]);
});

test("closing the window of Java Alloy reports nothing", { skip: process.platform === "win32" }, async () => {
    const errors = await errorsOf("echo warning >&2; exit 0", async java => {
        java.openEditor("hotel.als");
        await wait(1000);
    });
    assert.deepStrictEqual(errors, []);
});

test("a visualizer that the extension stops reports nothing", { skip: process.platform === "win32" }, async () => {
    const errors = await errorsOf("trap 'exit 143' TERM; while :; do sleep 0.1; done", async java => {
        java.openVisualizer("instance.xml");
        await wait(500);
        java.dispose();
        await wait(1000);
    });
    assert.deepStrictEqual(errors, []);
});
