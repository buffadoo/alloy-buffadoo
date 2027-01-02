const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), os = require("os"), path = require("path");
const provenance = require("../scripts/engineProvenance.js");
const pluginPackage = require("../package.json");

const valid = "alloy-cpp 0.1.0\nprotocol 1\nrevision 11414b0bf8af8c03fa441167c913cb02e96c97c8\n";

function fakeProgram(output) {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "vet-package-"));
    const program = path.join(folder, process.platform === "win32" ? "vet.exe" : "vet");
    if (process.platform === "win32")
        fs.writeFileSync(program, output);
    else
        fs.writeFileSync(program, `#!/bin/sh\nprintf '%s' '${output}'\n`, { mode: 0o755 });
    return program;
}

test("packaging metadata records engine provenance, binary hash and plugin version", { skip: process.platform === "win32" }, () => {
    const program = fakeProgram(valid);
    const { metadata } = provenance.prepareBundledEngine(program, { platform: `${process.platform}-${process.arch}` });
    assert.deepStrictEqual(metadata, {
        engineName: "alloy-cpp",
        engineVersion: "0.1.0",
        protocolVersion: 1,
        sourceRevision: "11414b0bf8af8c03fa441167c913cb02e96c97c8",
        binary: path.basename(program),
        binarySha256: provenance.sha256OfFile(program),
        pluginVersion: pluginPackage.version
    });
    assert.strictEqual(metadata.pluginVersion, "0.3.44");
    assert.strictEqual(provenance.validateEngineMetadata(metadata, 1), metadata);
    assert.deepStrictEqual(JSON.parse(provenance.formatEngineMetadata(metadata)), metadata);
});

test("packaging metadata validation rejects protocol mismatches and missing fields", () => {
    const metadata = {
        engineName: "alloy-cpp", engineVersion: "0.1.0", protocolVersion: 1,
        sourceRevision: "unknown", binary: "vet",
        binarySha256: "0".repeat(64), pluginVersion: "0.3.44"
    };
    assert.throws(() => provenance.validateEngineMetadata(metadata, 2), /requires protocol 2/);
    assert.throws(() => provenance.validateEngineMetadata({ ...metadata, engineName: "other" }), /instead of "alloy-cpp"/);
    assert.throws(() => provenance.validateEngineMetadata({ ...metadata, binarySha256: "abc" }), /SHA-256/);
    assert.throws(() => provenance.validateEngineMetadata({ ...metadata, sourceRevision: "bad value" }), /invalid source revision/);
    assert.throws(() => provenance.validateEngineMetadata({ ...metadata, pluginVersion: "" }), /plugin version/);
});

test("packaging fails clearly for a missing, legacy or mismatched bundled vet", { skip: process.platform === "win32" }, () => {
    assert.throws(() => provenance.versionTextForPackaging("/no/such/vet", { platform: "darwin-arm64", hostPlatform: "darwin-arm64" }),
        /does not exist/);
    assert.throws(() => provenance.prepareBundledEngine(fakeProgram("alloy-cpp 0.1.0\n")),
        /older than this extension.*vet\.languageServerPath/s);
    assert.throws(() => provenance.prepareBundledEngine(fakeProgram("alloy-cpp 0.2.0\nprotocol 2\nrevision abcdef0\n")),
        /engine protocol newer.*Update the Vet extension/s);
});

test("cross-platform packaging reads the generated version sidecar and requires it", () => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "vet-sidecar-"));
    const program = path.join(folder, "vet");
    fs.writeFileSync(program, "not executable on this host");
    const options = { platform: "linux-x64", hostPlatform: "darwin-arm64" };
    assert.throws(() => provenance.versionTextForPackaging(program, options), /sidecar.*is missing/s);
    fs.writeFileSync(provenance.versionSidecarPath(program), valid);
    const { metadata } = provenance.prepareBundledEngine(program, options);
    assert.strictEqual(metadata.sourceRevision, "11414b0bf8af8c03fa441167c913cb02e96c97c8");
    assert.strictEqual(metadata.binarySha256, provenance.sha256OfFile(program));
});
