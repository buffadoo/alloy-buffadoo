const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), os = require("os"), path = require("path");
const { importedModulesIn, sideEffectingModulesOf, guardDecision, sideEffectGuardFor } =
    require("../out/test/tla/tlaSideEffects.js");

/** What use gives for a folder with these files. */
function inFolder(files, use) {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "vet-side-effects-"));
    try {
        for (const [name, text] of Object.entries(files))
            fs.writeFileSync(path.join(folder, name), text);
        return use(folder);
    } finally {
        fs.rmSync(folder, { recursive: true, force: true });
    }
}

const sideEffectsOf = (files, module = "Main.tla") =>
    inFolder(files, folder => sideEffectingModulesOf(path.join(folder, module)));

test("imports are read from EXTENDS and INSTANCE, without comments and strings", () => {
    const text = `---- MODULE Main ----
EXTENDS Naturals,
  Sequences \\* not IOUtils
(* EXTENDS Json (* nested CSV *) *)
VARIABLE x
Text == "EXTENDS IOUtils, INSTANCE Json"
Uses == LET IO == INSTANCE IOUtils IN IO!IOExec
Other == INSTANCE CSV WITH x <- 1
====`;
    assert.deepStrictEqual(importedModulesIn(text), ["Naturals", "Sequences", "IOUtils", "CSV"]);
});

test("a module without side-effecting imports has no side effects", () => {
    assert.deepStrictEqual(sideEffectsOf({
        "Main.tla": "---- MODULE Main ----\nEXTENDS Naturals, Sequences, TLC\n====\n"
    }), []);
});

test("the side-effecting standard modules are detected in a sorted list", () => {
    assert.deepStrictEqual(sideEffectsOf({
        "Main.tla": "---- MODULE Main ----\nEXTENDS Json, CSV, IOUtils\n====\n"
    }), ["CSV", "IOUtils", "Json"]);
});

test("a local module that imports a side-effecting module is followed", () => {
    assert.deepStrictEqual(sideEffectsOf({
        "Main.tla": "---- MODULE Main ----\nEXTENDS Helper, TLC\n====\n",
        "Helper.tla": "---- MODULE Helper ----\nLOCAL INSTANCE IOUtils\n====\n"
    }), ["IOUtils"]);
});

test("a cycle of local modules ends and still finds their imports", () => {
    assert.deepStrictEqual(sideEffectsOf({
        "Main.tla": "---- MODULE Main ----\nEXTENDS Helper\n====\n",
        "Helper.tla": "---- MODULE Helper ----\nEXTENDS Main, CSV\n====\n"
    }), ["CSV"]);
});

test("the bundled modules that import IOUtils or Json count as side-effecting", () => {
    assert.deepStrictEqual(sideEffectsOf({
        "Main.tla": "---- MODULE Main ----\nEXTENDS SVG, ShiViz\n====\n"
    }), ["IOUtils", "Json"]);
});

test("a local module overrides a bundled one, while a standard module always wins", () => {
    assert.deepStrictEqual(sideEffectsOf({
        "Main.tla": "---- MODULE Main ----\nEXTENDS SVG\n====\n",
        "SVG.tla": "---- MODULE SVG ----\nEXTENDS Naturals\n====\n"
    }), []);
    assert.deepStrictEqual(sideEffectsOf({
        "Main.tla": "---- MODULE Main ----\nEXTENDS Json\n====\n",
        "Json.tla": "---- MODULE Json ----\nEXTENDS Naturals\n====\n"
    }), ["Json"]);
});

test("missing or unreadable modules do not stop the scan", () => {
    assert.deepStrictEqual(sideEffectsOf({
        "Main.tla": "---- MODULE Main ----\nEXTENDS Missing, NotThere, Json\n====\n"
    }), ["Json"]);
});

test("no side-effecting imports always allows the model to run", () => {
    for (const isTrusted of [true, false])
        for (const confirmSideEffects of [true, false])
            assert.deepStrictEqual(guardDecision([], { isTrusted, confirmSideEffects }), { action: "allow", modules: [] });
});

test("a side-effecting model is blocked in an untrusted workspace, whatever the setting", () => {
    for (const confirmSideEffects of [true, false])
        assert.deepStrictEqual(guardDecision(["IOUtils"], { isTrusted: false, confirmSideEffects }), { action: "block", modules: ["IOUtils"] });
});

test("a side-effecting model asks for confirmation in a trusted workspace unless the setting is off", () => {
    assert.deepStrictEqual(guardDecision(["CSV", "Json"], { isTrusted: true, confirmSideEffects: true }), { action: "confirm", modules: ["CSV", "Json"] });
    assert.deepStrictEqual(guardDecision(["CSV", "Json"], { isTrusted: true, confirmSideEffects: false }), { action: "allow", modules: ["CSV", "Json"] });
});

test("the guard decision of a module file uses the imports of the module", () => {
    inFolder({
        "Main.tla": "---- MODULE Main ----\nEXTENDS Helper\n====\n",
        "Helper.tla": "---- MODULE Helper ----\nINSTANCE IOUtils\n====\n"
    }, folder => {
        assert.deepStrictEqual(sideEffectGuardFor(path.join(folder, "Main.tla"), { isTrusted: true, confirmSideEffects: true }),
            { action: "confirm", modules: ["IOUtils"] });
        assert.deepStrictEqual(sideEffectGuardFor(path.join(folder, "Main.tla"), { isTrusted: true, confirmSideEffects: false }),
            { action: "allow", modules: ["IOUtils"] });
    });
});
