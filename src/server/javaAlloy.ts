import { ChildProcess, spawn } from 'child_process';
import { AddressInfo, createServer } from 'net';
import { StreamInfo } from 'vscode-languageclient/node';

/** The programs of the Java Alloy jar that the setting alloy.javaAlloyJar names. */
export class JavaAlloy {
    private readonly processes = new Map<string, ChildProcess>();

    constructor(private readonly jar: string, private readonly reportError: (message: string) => void) { }

    /** Starts the language server, which connects to a port that this function opens. */
    startLanguageServer(): Promise<StreamInfo> {
        return new Promise((resolve, reject) => {
            const listener = createServer(socket => {
                listener.close();
                resolve({ reader: socket, writer: socket });
            });
            listener.on('error', reject);
            listener.listen(0, 'localhost', () => {
                const server = this.start('ls', String((listener.address() as AddressInfo).port));
                server.once('exit', code => {
                    listener.close();
                    reject(new Error(`Java Alloy stopped with exit code ${code}.`));
                });
                server.once('error', reject);
            });
        });
    }

    openEditor(modelFile?: string): void {
        this.start('gui', ...(modelFile ? [modelFile] : []));
    }

    openVisualizer(instanceFile: string): void {
        this.processes.get('viz')?.kill();
        this.start('viz', instanceFile);
    }

    /** Stops the language server and the visualizer. The editor window stays open. */
    dispose(): void {
        this.processes.get('ls')?.kill();
        this.processes.get('viz')?.kill();
    }

    private start(program: string, ...parameters: string[]): ChildProcess {
        const child = spawn('java', ['-jar', this.jar, program, ...parameters], { stdio: 'ignore' });
        child.on('error', error => this.reportError(`Java Alloy did not start: ${error.message}`));
        this.processes.set(program, child);
        return child;
    }
}
