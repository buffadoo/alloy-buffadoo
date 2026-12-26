import { ChildProcess, execFile, spawn } from 'child_process';
import { existsSync } from 'fs';
import { mkdtemp, rm } from 'fs/promises';
import { tmpdir } from 'os';
import * as path from 'path';
import { promisify } from 'util';
import { TraceCheck } from './traceCheck';
import { ProgramEnd } from './traceCheckResult';

/** The alloy program that does a trace check, one check at a time. */
export class TraceCheckProgram {
    private process: ChildProcess | undefined;
    /** The folder with the traces of the counterexamples and examples, which the visualizer shows after the check. */
    private traceFolder: string | undefined;
    private traceCount = 0;

    constructor(private readonly program: string) { }

    get isRunning(): boolean {
        return this.process !== undefined;
    }

    /** The variable sigs and fields of the model and of the files that it opens. Rejects when the model has an error. */
    async listVariables(modelFile: string): Promise<string[]> {
        const { stdout } = await promisify(execFile)(this.program, ['variables', modelFile]);
        return stdout.split('\n').filter(name => name !== '');
    }

    async run({ parameters, writesTrace, writesExample }: TraceCheck, modelFile: string): Promise<ProgramEnd> {
        const traceFile = writesTrace ? await this.newTraceFile('counterexample') : undefined;
        const exampleFile = writesExample ? await this.newTraceFile('example') : undefined;
        const end = await this.start([...parameters, ...(traceFile ? ['--trace', traceFile] : []),
            ...(exampleFile ? ['--example', exampleFile] : []), modelFile]);
        return {
            ...end, ...(traceFile && existsSync(traceFile) ? { traceFile } : {}),
            ...(exampleFile && existsSync(exampleFile) ? { exampleFile } : {})
        };
    }

    /** Removes the traces. */
    async dispose(): Promise<void> {
        this.stop();
        if (this.traceFolder)
            await rm(this.traceFolder, { recursive: true, force: true });
    }

    private async newTraceFile(name: 'counterexample' | 'example'): Promise<string> {
        this.traceFolder ??= await mkdtemp(path.join(tmpdir(), 'alloy-traces-'));
        return path.join(this.traceFolder, `${name}${++this.traceCount}.xml`);
    }

    /** Stops the program. */
    stop(): void {
        this.process?.kill('SIGKILL');
    }

    private async start(parameters: string[]): Promise<ProgramEnd> {
        const child = spawn(this.program, parameters, { stdio: ['ignore', 'pipe', 'pipe'], cwd: path.dirname(parameters[parameters.length - 1]) });
        this.process = child;
        const end: ProgramEnd = { exitCode: null, output: '', errors: '' };
        child.stdout.setEncoding('utf8').on('data', text => end.output += text);
        child.stderr.setEncoding('utf8').on('data', text => end.errors += text);
        const exitCode = await new Promise<number | null>(resolve => {
            child.once('error', error => { end.errors = error.message; resolve(1); });
            child.once('close', resolve);
        });
        this.process = undefined;
        return { ...end, exitCode };
    }
}
