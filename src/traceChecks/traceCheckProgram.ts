import { ChildProcess, execFile, spawn } from 'child_process';
import { mkdtemp, rm } from 'fs/promises';
import { tmpdir } from 'os';
import * as path from 'path';
import { promisify } from 'util';
import { TraceCheck } from './traceCheck';
import { ProgramEnd } from './traceCheckResult';

/** The alloy program that does a trace check with the mCRL2 tools, one check at a time. */
export class TraceCheckProgram {
    private process: ChildProcess | undefined;

    /** toolFolder is the folder of the mCRL2 tools, which the variable ALLOY_MCRL2_BIN replaces. */
    constructor(private readonly program: string, private readonly toolFolder: string) { }

    get isRunning(): boolean {
        return this.process !== undefined;
    }

    /** The variable sigs and fields of the model and of the files that it opens. Rejects when the model has an error. */
    async listVariables(modelFile: string): Promise<string[]> {
        const { stdout } = await promisify(execFile)(this.program, ['variables', modelFile]);
        return stdout.split('\n').filter(name => name !== '');
    }

    async run({ parameters }: TraceCheck, modelFile: string): Promise<ProgramEnd> {
        // A stopped program leaves its files, so it gets a folder that is removed here.
        const folder = await mkdtemp(path.join(tmpdir(), 'alloy-trace-check-'));
        try {
            return await this.start([...parameters, modelFile], folder);
        } finally {
            this.process = undefined;
            await rm(folder, { recursive: true, force: true });
        }
    }

    /** Stops the program and the mCRL2 tools that it started, which are in its process group. */
    stop(): void {
        if (this.process?.pid)
            process.kill(-this.process.pid, 'SIGKILL');
    }

    private start(parameters: string[], folder: string): Promise<ProgramEnd> {
        const child = spawn(this.program, parameters, {
            detached: true,
            stdio: ['ignore', 'pipe', 'pipe'],
            env: { ...process.env, ALLOY_MCRL2_BIN: process.env.ALLOY_MCRL2_BIN || this.toolFolder, TMPDIR: folder }
        });
        this.process = child;
        const end: ProgramEnd = { exitCode: null, output: '', errors: '' };
        child.stdout.setEncoding('utf8').on('data', text => end.output += text);
        child.stderr.setEncoding('utf8').on('data', text => end.errors += text);
        return new Promise(resolve => {
            child.once('error', error => resolve({ exitCode: 1, output: '', errors: error.message }));
            child.once('close', exitCode => resolve({ ...end, exitCode }));
        });
    }
}
