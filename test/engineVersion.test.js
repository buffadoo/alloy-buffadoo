const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), os = require("os"), path = require("path");
const {
    parseEngineVersionOutput, checkEngineCompatibility, checkEngineProgram,
    describeEngineVersion, EXPECTED_ENGINE_PROTOCOL_VERSION
} = require("../out/test/server/engineVersion.js");
const provenance = require("../scripts/engineProvenance.js");
const pluginPackage = require("../package.json");

const valid = "alloy-cpp 0.1.0\nprotocol 1\nrevision 11414b0bf8af8c03fa441167c913cb02e96c97c8\n";

test("the expected protocol version is the one in package.json", () => {
    assert.strictEqual(EXPECTED_ENGINE_PROTOCOL_VERSION, pluginPackage.vetEngineProtocol);
    assert.strictEqual(provenance.expectedProtocolVersion(), pluginPackage.vetEngineProtocol);
});

test("parses the stable three-line version output", () => {
    const parsed = parseEngineVersionOutput(valid);
    assert.deepStrictEqual(parsed, {
        ok: true,
        engine: {
            name: "alloy-cpp", version: "0.1.0", protocolVersion: 1,
            sourceRevision: "11414b0bf8af8c03fa441167c913cb02e96c97c8"
        }
    });
    assert.strictEqual(describeEngineVersion(parsed.engine),
        "alloy-cpp 0.1.0 (protocol 1, revision 11414b0bf8af8c03fa441167c913cb02e96c97c8)");
});

test("parses CRLF, an unknown future field and an unknown revision", () => {
    const parsed = parseEngineVersionOutput(
        "alloy-cpp 2.0.0\r\nprotocol 3\r\nrevision unknown\r\nbuild future\r\n");
    assert.strictEqual(parsed.ok, true);
    assert.deepStrictEqual(parsed.engine, {
        name: "alloy-cpp", version: "2.0.0", protocolVersion: 3, sourceRevision: "unknown"
    });
});

test("rejects legacy and malformed version output", () => {
    const legacy = parseEngineVersionOutput("alloy-cpp 0.1.0\n");
    assert.strictEqual(legacy.ok, false);
    assert.strictEqual(legacy.reason, "missing-protocol");
    assert.strictEqual(legacy.version, "0.1.0");

    assert.strictEqual(parseEngineVersionOutput("").reason, "empty");
    assert.strictEqual(parseEngineVersionOutput("not alloy\n").reason, "not-engine");
    assert.strictEqual(parseEngineVersionOutput("alloy-cpp 0.1.0\nprotocol one\nrevision unknown\n").reason,
        "invalid-protocol");
    assert.strictEqual(parseEngineVersionOutput("alloy-cpp 0.1.0\nprotocol 1\n").reason, "missing-revision");
    assert.strictEqual(parseEngineVersionOutput("alloy-cpp 0.1.0\nprotocol 1\nrevision nope\n").reason,
        "invalid-revision");
    assert.strictEqual(parseEngineVersionOutput("alloy-cpp 0.1.0\nprotocol 1\nrevision unknown\nbad\n").reason,
        "malformed-line");
    assert.strictEqual(parseEngineVersionOutput("alloy-cpp 0.1.0\nprotocol 1\nprotocol 1\nrevision unknown\n").reason,
        "duplicate-key");
});

test("accepts a compatible engine and reports its provenance", () => {
    const result = checkEngineCompatibility(valid, 1, { programPath: "/opt/alloy-cpp/vet", custom: true });
    assert.strictEqual(result.compatible, true);
    assert.strictEqual(result.engine.version, "0.1.0");
    assert.match(result.message, /\/opt\/alloy-cpp\/vet/);
    assert.match(result.message, /protocol 1/);
    assert.match(result.message, /11414b0bf8af8c03fa441167c913cb02e96c97c8/);
});

test("rejects an older engine without a protocol with guidance for a custom path", () => {
    const result = checkEngineCompatibility("alloy-cpp 0.1.0\n", 1, { programPath: "/custom/vet", custom: true });
    assert.strictEqual(result.compatible, false);
    assert.strictEqual(result.reason, "missing-protocol");
    assert.match(result.message, /older than this extension/);
    assert.match(result.message, /protocol 1/);
    assert.match(result.message, /vet\.languageServerPath/);
});

test("rejects older and newer protocol versions with distinct actionable messages", () => {
    const older = checkEngineCompatibility("alloy-cpp 0.1.0\nprotocol 1\nrevision abcdef0\n", 2, { custom: true });
    assert.strictEqual(older.compatible, false);
    assert.strictEqual(older.reason, "protocol-mismatch");
    assert.strictEqual(older.actualProtocolVersion, 1);
    assert.strictEqual(older.expectedProtocolVersion, 2);
    assert.match(older.message, /protocol older/);
    assert.match(older.message, /engine protocol 2/);
    assert.match(older.message, /vet\.languageServerPath/);

    const newer = checkEngineCompatibility("alloy-cpp 0.2.0\nprotocol 3\nrevision abcdef0\n", 1, { custom: false });
    assert.strictEqual(newer.compatible, false);
    assert.strictEqual(newer.reason, "protocol-mismatch");
    assert.match(newer.message, /protocol newer/);
    assert.match(newer.message, /Update the Vet extension/);
    assert.doesNotMatch(newer.message, /vet\.languageServerPath/);
});

test("the extension and packaging parsers agree", () => {
    for (const text of [valid, "alloy-cpp 0.1.0\n", "bad\n", "alloy-cpp 0.2.0\nprotocol 2\nrevision abcdef0\n"]) {
        assert.deepStrictEqual(parseEngineVersionOutput(text), provenance.parseEngineVersionOutput(text));
        const ts = checkEngineCompatibility(text, 1, { programPath: "/p/vet", custom: true });
        const js = provenance.checkEngineCompatibility(text, 1, { programPath: "/p/vet", custom: true });
        assert.strictEqual(ts.compatible, js.compatible);
        assert.strictEqual(ts.message, js.message);
        assert.strictEqual(ts.reason, js.reason);
    }
});

function fakeProgram(output, name = "vet") {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), "vet-engine-"));
    const program = path.join(folder, name);
    fs.writeFileSync(program, `#!/bin/sh\nprintf '%s' '${output}'\n`, { mode: 0o755 });
    return program;
}

test("probes a compatible program and rejects a mismatched or missing one", { skip: process.platform === "win32" }, async () => {
    const good = await checkEngineProgram(fakeProgram(valid), 1, { custom: true });
    assert.strictEqual(good.compatible, true);
    const old = await checkEngineProgram(fakeProgram("alloy-cpp 0.1.0\n"), 1, { custom: true });
    assert.strictEqual(old.compatible, false);
    assert.strictEqual(old.reason, "missing-protocol");
    assert.match(old.message, /vet\.languageServerPath/);
    const missing = await checkEngineProgram(path.join(os.tmpdir(), "no-such-vet-program"), 1, { custom: true });
    assert.strictEqual(missing.compatible, false);
    assert.strictEqual(missing.reason, "unreadable");
    assert.match(missing.message, /does not exist or is not executable/);
});
