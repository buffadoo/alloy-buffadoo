import { execFile } from 'child_process';

/** The engine/plugin protocol version that this extension supports. */
export const EXPECTED_ENGINE_PROTOCOL_VERSION = 1;
export const ENGINE_NAME = 'alloy-cpp';

export interface EngineVersionInfo {
    name: string;
    version: string;
    protocolVersion: number;
    sourceRevision: string;
}

export type EngineVersionParseErrorReason =
    'empty' | 'not-engine' | 'malformed-line' | 'duplicate-key' | 'missing-protocol' |
    'invalid-protocol' | 'missing-revision' | 'invalid-revision';

export type EngineVersionParseResult =
    | { ok: true; engine: EngineVersionInfo }
    | { ok: false; reason: EngineVersionParseErrorReason; message: string; version?: string };

/**
 * Parses the lines of `vet --version`:
 *   alloy-cpp VERSION
 *   protocol PROTOCOL
 *   revision REVISION
 * Unknown key/value lines are ignored for forward compatibility.
 */
export function parseEngineVersionOutput(text: string): EngineVersionParseResult {
    const lines = text.split(/\r?\n/).map(line => line.trim()).filter(line => line !== '');
    if (lines.length === 0)
        return { ok: false, reason: 'empty', message: 'vet --version wrote no output' };
    const first = lines[0].match(/^alloy-cpp\s+(\S+)$/);
    if (!first)
        return { ok: false, reason: 'not-engine', message: `the first line is not "alloy-cpp VERSION": ${JSON.stringify(lines[0])}` };
    const values = new Map<string, string>();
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

export function describeEngineVersion(engine: EngineVersionInfo): string {
    return `alloy-cpp ${engine.version} (protocol ${engine.protocolVersion}, revision ${engine.sourceRevision})`;
}

export type EngineCompatibilityReason =
    EngineVersionParseErrorReason | 'protocol-mismatch' | 'unreadable';

export interface EngineCompatibilitySuccess {
    compatible: true;
    engine: EngineVersionInfo;
    message: string;
    expectedProtocolVersion: number;
}

export interface EngineCompatibilityFailure {
    compatible: false;
    reason: EngineCompatibilityReason;
    message: string;
    engine?: EngineVersionInfo;
    expectedProtocolVersion: number;
    actualProtocolVersion?: number;
}

export type EngineCompatibility = EngineCompatibilitySuccess | EngineCompatibilityFailure;

export interface CompatibilityOptions {
    programPath?: string;
    /** True for vet.languageServerPath; false for the program in the extension. Defaults to true. */
    custom?: boolean;
}

export function checkEngineCompatibility(
    text: string, expected: number = EXPECTED_ENGINE_PROTOCOL_VERSION, options: CompatibilityOptions = {}
): EngineCompatibility {
    const { programPath } = options;
    const custom = options.custom !== false;
    const label = programPath ? `The vet program at ${programPath}` : 'The vet program';
    const parsed = parseEngineVersionOutput(text);
    const settingGuidance = custom
        ? 'Set vet.languageServerPath to a compatible alloy-cpp vet program, or clear it to use the program in the extension.'
        : 'Reinstall the Vet extension, or set vet.languageServerPath to a compatible alloy-cpp vet program.';
    if (!parsed.ok) {
        let message: string;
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
        return {
            compatible: false, reason: 'protocol-mismatch', engine,
            message: `${label} uses ${describeEngineVersion(engine)}, which has an engine protocol ${direction} than the protocol ${expected} that this extension supports. ${guidance}`,
            expectedProtocolVersion: expected, actualProtocolVersion: engine.protocolVersion
        };
    }
    return {
        compatible: true, engine, expectedProtocolVersion: expected,
        message: `${label} is ${describeEngineVersion(engine)}, compatible with engine protocol ${expected}.`
    };
}

function runVersion(program: string): Promise<string> {
    return new Promise((resolve, reject) => {
        execFile(program, ['--version'], { encoding: 'utf8', timeout: 10000, windowsHide: true, maxBuffer: 64 * 1024 },
            (error, stdout) => error ? reject(error) : resolve(stdout));
    });
}

/** Runs `program --version` and checks that the program is compatible with this extension. */
export async function checkEngineProgram(
    program: string, expected: number = EXPECTED_ENGINE_PROTOCOL_VERSION, options: CompatibilityOptions = {}
): Promise<EngineCompatibility> {
    const custom = options.custom !== false;
    const label = options.programPath ?? `The vet program at ${program}`;
    let output: string;
    try {
        output = await runVersion(program);
    } catch (error) {
        const failure = error as NodeJS.ErrnoException;
        const detail = failure.code === 'ENOENT'
            ? 'the file does not exist or is not executable'
            : (failure.message || String(error));
        const guidance = custom
            ? 'Check that vet.languageServerPath points to a compatible alloy-cpp vet program, or clear it to use the program in the extension.'
            : 'Reinstall the Vet extension, or set vet.languageServerPath to a compatible alloy-cpp vet program.';
        return {
            compatible: false, reason: 'unreadable', expectedProtocolVersion: expected,
            message: `${label} could not be run with --version (${detail}). ${guidance}`
        };
    }
    return checkEngineCompatibility(output, expected, { programPath: program, custom });
}
