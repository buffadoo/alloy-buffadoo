// Checks the engine that actually ships in bin/ (the build made by
// `npm run package-extension`). The other tests use synthetic version output,
// so they cannot see a change in what the real program reports; this one can.
const test = require("node:test"), assert = require("node:assert");
const fs = require("fs"), path = require("path");
const { checkEngineProgram, describeEngineVersion, EXPECTED_ENGINE_PROTOCOL_VERSION } =
    require("../out/test/server/engineVersion.js");
const provenance = require("../scripts/engineProvenance.js");

const binFolder = path.join(__dirname, "..", "bin");
const program = path.join(binFolder, process.platform === "win32" ? "vet.exe" : "vet");
const metadataFile = path.join(binFolder, "engine.json");
const missing = !fs.existsSync(program);

test("the bundled engine answers --version and is compatible with this extension",
    { skip: missing && "there is no bin/vet; run npm run package-extension first" }, async () => {
        const compatibility = await checkEngineProgram(program, EXPECTED_ENGINE_PROTOCOL_VERSION, { custom: false });
        assert.strictEqual(compatibility.compatible, true, compatibility.message);
        assert.strictEqual(compatibility.engine.name, "vet", describeEngineVersion(compatibility.engine));
        assert.strictEqual(compatibility.engine.protocolVersion, EXPECTED_ENGINE_PROTOCOL_VERSION);
        assert.ok(compatibility.engine.sourceRevision, "the engine reports no source revision");
    });

test("the bundled engine metadata matches the binary",
    { skip: (missing || !fs.existsSync(metadataFile)) && "there is no bin/vet and bin/engine.json" }, () => {
        const metadata = provenance.validateEngineMetadata(
            JSON.parse(fs.readFileSync(metadataFile, "utf8")), EXPECTED_ENGINE_PROTOCOL_VERSION);
        assert.strictEqual(metadata.binarySha256, provenance.sha256OfFile(program),
            "bin/engine.json does not describe the bundled binary");
    });
