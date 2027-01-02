// Reads and checks the version and provenance that an alloy-cpp vet program
// reports, and builds the metadata that packaging records in the package.
const crypto = require('crypto'), fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');

const extensionFolder = path.join(__dirname, '..');
const ENGINE_NAME = 'alloy-cpp';

function packageJson() {
    return JSON.parse(fs.readFileSync(path.join(extensionFolder, 'package.json'), 'utf8'));
}

/** The engine/plugin protocol version that this extension supports. */
function expectedProtocolVersion() {
    const value = packageJson().vetEngineProtocol;
    if (!Number.isInteger(value) || value < 1)
        throw new Error('package.json must have a positive integer vetEngineProtocol');
    return value;
}

/**
 * Parses the three or more lines of `vet --version`:
 *   alloy-cpp VERSION
 *   protocol PROTOCOL
 *   revision REVISION
 * Unknown key/value lines are ignored for forward compatibility.
 */
function parseEngineVersionOutput(text) {
    const lines = String(text).split(/\r?\n/).map(line => line.trim()).filter(line => line !== '');
    if (lines.length === 0)
        return { ok: false, reason: 'empty', message: 'vet --version wrote no output' };
    const first = lines[0].match(/^alloy-cpp\s+(\S+)$/);
    if (!first)
        return { ok: false, reason: 'not-engine', message: `the first line is not "alloy-cpp VERSION": ${JSON.stringify(lines[0])}` };
    const values = new Map();
    for (const line of lines.slice(1)) {
        const match = line.match(/^([a-z][a-z0-9-]*)\s+(\S+)$/);
        if (!match)
            return { ok: false, reason: 'malformed-line', version: first[1], message: `the line is not "key value": ${JSON.stringify(line)}` };
        if (values.has(match[1]))
            return { ok: false, reason: 'duplicate-key', version: first[1], message: `the key ${match[1]} appears more than once` };
        values.set(match[1], match[2]);
    }
    const protocolText = values.get('protocol');
    if (protocolText === undefined)
        return { ok: false, reason: 'missing-protocol', version: first[1], message: `alloy-cpp ${first[1]} reports no protocol version` };
    if (!/^[0-9]+$/.test(protocolText) || Number(protocolText) < 1 || !Number.isSafeInteger(Number(protocolText)))
        return { ok: false, reason: 'invalid-protocol', version: first[1], message: `invalid protocol version ${JSON.stringify(protocolText)}` };
    const revision = values.get('revision');
    if (revision === undefined)
        return { ok: false, reason: 'missing-revision', version: first[1], message: `alloy-cpp ${first[1]} reports no source revision` };
    if (!/^(unknown|[0-9a-fA-F]{7,64})$/.test(revision))
        return { ok: false, reason: 'invalid-revision', version: first[1], message: `invalid source revision ${JSON.stringify(revision)}` };
    return {
        ok: true,
        engine: { name: ENGINE_NAME, version: first[1], protocolVersion: Number(protocolText), sourceRevision: revision }
    };
}

function describeEngineVersion(engine) {
    return `alloy-cpp ${engine.version} (protocol ${engine.protocolVersion}, revision ${engine.sourceRevision})`;
}

function checkEngineCompatibility(text, expected = expectedProtocolVersion(), options = {}) {
    const programPath = options.programPath;
    const custom = options.custom !== false;
    const label = programPath ? `The vet program at ${programPath}` : 'The vet program';
    const parsed = parseEngineVersionOutput(text);
    const settingGuidance = custom
        ? 'Set vet.languageServerPath to a compatible alloy-cpp vet program, or clear it to use the program in the extension.'
        : 'Reinstall the Vet extension, or set vet.languageServerPath to a compatible alloy-cpp vet program.';
    if (!parsed.ok) {
        let message;
        if (parsed.reason === 'missing-protocol')
            message = `${label} reports alloy-cpp ${parsed.version} without an engine protocol version, so the program is older than this extension, which requires engine protocol ${expected}. ${settingGuidance}`;
        else if (parsed.reason === 'empty' || parsed.reason === 'not-engine')
            message = `${label} did not answer "vet --version" as an alloy-cpp program (${parsed.message}). Check that vet.languageServerPath points to an alloy-cpp vet program, or clear the setting to use the bundled program.`;
        else
            message = `${label} reported incomplete version information (${parsed.message}). ${settingGuidance}`;
        return { compatible: false, reason: parsed.reason, message, expectedProtocolVersion: expected };
    }
    const { engine } = parsed;
    if (engine.protocolVersion !== expected) {
        const older = engine.protocolVersion < expected;
        const direction = older ? 'older' : 'newer';
        const guidance = older
            ? (custom
                ? `Set vet.languageServerPath to a vet program with engine protocol ${expected}, or clear the setting to use the program in the extension.`
                : `Reinstall the Vet extension with a matching alloy-cpp program, or set vet.languageServerPath to a vet program with engine protocol ${expected}.`)
            : (custom
                ? `Update the Vet extension to one that supports engine protocol ${engine.protocolVersion}, or point vet.languageServerPath at an alloy-cpp program with engine protocol ${expected}.`
                : `Update the Vet extension to one that supports engine protocol ${engine.protocolVersion}.`);
        const message = `${label} uses ${describeEngineVersion(engine)}, which has an engine protocol ${direction} than the protocol ${expected} that this extension supports. ${guidance}`;
        return {
            compatible: false, reason: 'protocol-mismatch', engine, message,
            expectedProtocolVersion: expected, actualProtocolVersion: engine.protocolVersion
        };
    }
    return {
        compatible: true, engine, expectedProtocolVersion: expected,
        message: `${label} is ${describeEngineVersion(engine)}, compatible with engine protocol ${expected}.`
    };
}

/** The sidecar file that a build or build-programs.sh writes next to a vet program. */
function versionSidecarPath(program) {
    return `${program}.version.txt`;
}

/**
 * Gets the `vet --version` text of a program for packaging. A program for the
 * host platform is run. For another target platform it cannot run here, so
 * the generated sidecar next to it is required.
 */
function versionTextForPackaging(program, options = {}) {
    if (!fs.existsSync(program))
        throw new Error(`The vet program ${program} does not exist. Build alloy-cpp as Build.md describes, and pass its build folder or program path.`);
    const platform = options.platform || `${process.platform}-${process.arch}`;
    const hostPlatform = options.hostPlatform || `${process.platform}-${process.arch}`;
    if (platform === hostPlatform) {
        try {
            return execFileSync(program, ['--version'], { encoding: 'utf8', timeout: 10000, stdio: ['ignore', 'pipe', 'pipe'] });
        } catch (error) {
            throw new Error(`Could not run ${program} --version: ${error.message}`);
        }
    }
    const sidecar = versionSidecarPath(program);
    if (!fs.existsSync(sidecar))
        throw new Error(`Cannot run ${program} for ${platform} on ${hostPlatform}, and the version sidecar ${sidecar} is missing. Build alloy-cpp with the current CMake and copy vet.version.txt next to the program, or package on ${platform}.`);
    return fs.readFileSync(sidecar, 'utf8');
}

function sha256OfFile(file) {
    return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
}

function buildEngineMetadata({ engine, binaryPath, pluginVersion }) {
    return {
        engineName: engine.name,
        engineVersion: engine.version,
        protocolVersion: engine.protocolVersion,
        sourceRevision: engine.sourceRevision,
        binary: path.basename(binaryPath),
        binarySha256: sha256OfFile(binaryPath),
        pluginVersion
    };
}

function validateEngineMetadata(metadata, expected = expectedProtocolVersion()) {
    if (!metadata || typeof metadata !== 'object')
        throw new Error('The engine metadata is not a JSON object.');
    if (metadata.engineName !== ENGINE_NAME)
        throw new Error(`The engine metadata names ${JSON.stringify(metadata.engineName)} instead of "${ENGINE_NAME}".`);
    if (typeof metadata.engineVersion !== 'string' || !/^\S+$/.test(metadata.engineVersion))
        throw new Error('The engine metadata has no engine version.');
    if (!Number.isInteger(metadata.protocolVersion) || metadata.protocolVersion !== expected)
        throw new Error(`The bundled vet program has engine protocol ${metadata.protocolVersion}, but this extension requires protocol ${expected}.`);
    if (typeof metadata.sourceRevision !== 'string' || !/^(unknown|[0-9a-fA-F]{7,64})$/.test(metadata.sourceRevision))
        throw new Error(`The engine metadata has an invalid source revision: ${JSON.stringify(metadata.sourceRevision)}.`);
    if (typeof metadata.binary !== 'string' || metadata.binary.length === 0)
        throw new Error('The engine metadata has no binary name.');
    if (typeof metadata.binarySha256 !== 'string' || !/^[0-9a-f]{64}$/.test(metadata.binarySha256))
        throw new Error('The engine metadata has no SHA-256 of the binary.');
    if (typeof metadata.pluginVersion !== 'string' || metadata.pluginVersion.length === 0)
        throw new Error('The engine metadata has no plugin version.');
    return metadata;
}

function formatEngineMetadata(metadata) {
    return JSON.stringify(metadata, null, 2) + '\n';
}

/** Checks a program and returns its validated metadata, or throws a clear error. */
function prepareBundledEngine(program, options = {}) {
    const expected = options.expectedProtocolVersion ?? expectedProtocolVersion();
    const platform = options.platform || `${process.platform}-${process.arch}`;
    const hostPlatform = options.hostPlatform || `${process.platform}-${process.arch}`;
    const text = versionTextForPackaging(program, { platform, hostPlatform });
    const compatibility = checkEngineCompatibility(text, expected, { programPath: program, custom: false });
    if (!compatibility.compatible)
        throw new Error(compatibility.message);
    const pluginVersion = options.pluginVersion || packageJson().version;
    const metadata = validateEngineMetadata(
        buildEngineMetadata({ engine: compatibility.engine, binaryPath: program, pluginVersion }), expected);
    return { compatibility, metadata };
}

module.exports = {
    ENGINE_NAME,
    parseEngineVersionOutput,
    describeEngineVersion,
    checkEngineCompatibility,
    versionSidecarPath,
    versionTextForPackaging,
    sha256OfFile,
    buildEngineMetadata,
    validateEngineMetadata,
    formatEngineMetadata,
    expectedProtocolVersion,
    prepareBundledEngine
};
