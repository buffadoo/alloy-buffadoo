import * as vscode from 'vscode';
import { ParseTreeView } from './parseTree/parseTreeView';
import { ModelCommands } from './runs/modelCommands';
import { OutputMessage } from './runs/outputMessage';
import { RunHistory } from './runs/runHistory';
import { alloyProgram } from './server/alloyProgram';
import { checkEngineProgram, EXPECTED_ENGINE_PROTOCOL_VERSION } from './server/engineVersion';
import { JavaAlloy } from './server/javaAlloy';
import { LanguageServer } from './server/languageServer';
import { RunLinks } from './server/runLinks';
import { Settings } from './settings';
import { tlaResultsOf } from './tla/tlaChecks';
import { TlaCommands } from './tla/tlaCommands';
import { TraceCheck } from './traceChecks/traceCheck';
import { TraceCheckCommands } from './traceChecks/traceCheckCommands';
import { TraceCheckProgram } from './traceChecks/traceCheckProgram';
import { ProgramEnd, TraceCheckResults, resultOf } from './traceChecks/traceCheckResult';
import { VisualizerPage } from './visualizer/visualizerPage';
import { VisualizerPanel } from './visualizer/visualizerPanel';

/** The language server and the views of the extension, from its activation to its end. */
export class AlloySession {
    readonly history = new RunHistory();
    readonly visualizer: VisualizerPanel;
    private readonly java: JavaAlloy | undefined;
    private readonly links = new RunLinks();
    private readonly server: LanguageServer;
    private readonly commands: ModelCommands;
    private readonly parseTree: ParseTreeView;
    private readonly traceCheckProgram: TraceCheckProgram;
    private readonly traceCheckCommands: TraceCheckCommands;
    private readonly tlaCommands: TlaCommands;

    constructor(private readonly context: vscode.ExtensionContext) {
        const jar = Settings.javaAlloyJar;
        this.java = jar ? new JavaAlloy(jar, message => void vscode.window.showErrorMessage(message)) : undefined;
        this.server = new LanguageServer(context, this.java, this.links.middleware);
        this.commands = new ModelCommands(this.server, this.history, () => this.stopRun());
        this.traceCheckProgram = new TraceCheckProgram(alloyProgram(context));
        this.tlaCommands = new TlaCommands(this.server, this.commands,
            (check, moduleFile) => this.checkTraces(check, moduleFile, tlaResultsOf));
        this.traceCheckCommands = new TraceCheckCommands(this.server, this.commands, context.workspaceState,
            modelFile => this.traceCheckProgram.listVariables(modelFile),
            (check, modelFile) => this.checkTraces(check, modelFile, end => ({ results: [resultOf(end)], notes: [] })));
        this.parseTree = new ParseTreeView(this.server.client);
        this.visualizer = new VisualizerPanel(this.server,
            new VisualizerPage(context.extensionPath), context.globalState, this.history,
            { stop: () => void this.stopRun(), open: link => this.openResult(link) });
    }

    async start(): Promise<void> {
        const program = alloyProgram(this.context);
        const customProgram = Settings.languageServerPath !== '';
        const compatibility = await checkEngineProgram(program, EXPECTED_ENGINE_PROTOCOL_VERSION, { custom: customProgram });
        if (!compatibility.compatible) {
            void vscode.window.showErrorMessage(compatibility.message);
            throw new Error(compatibility.message);
        }
        const engineOutput = vscode.window.createOutputChannel('Vet');
        this.context.subscriptions.push(engineOutput);
        engineOutput.appendLine(compatibility.message);
        console.info(`Vet: ${compatibility.message}`);
        const { client } = this.server;
        client.onNotification('alloy/showExecutionOutput', (output: OutputMessage) => this.addOutput(output));
        // Java's server asks for a visualizer. The C++ server has its own.
        client.onNotification('alloy/OpenModel', (file: string) => this.java?.openVisualizer(file));
        this.context.subscriptions.push(
            this.server.onStopped(() => this.abandonRun()),
            vscode.workspace.onDidChangeConfiguration(change => this.applySettings(change)),
            ...this.commands.register(),
            ...this.traceCheckCommands.register(),
            ...this.tlaCommands.register(),
            ...this.parseTree.register(),
            ...this.registerResultCommands('vet'),
            ...this.registerResultCommands('vet.tla'),
            vscode.commands.registerCommand('vet.showParseTree', () =>
                this.commands.withModel(({ document }) => this.parseTree.show(document.uri.toString()))),
            vscode.commands.registerCommand('vet.openModelInJavaAlloy', () => this.openModelInJavaAlloy()));
        await client.start();
    }

    /** The commands for runs and results, which each language has under its own prefix. */
    private registerResultCommands(prefix: string): vscode.Disposable[] {
        return [
            vscode.commands.registerCommand(`${prefix}.stopRun`, () => this.stopRun()),
            vscode.commands.registerCommand(`${prefix}.showResults`, () => this.visualizer.showResults()),
            vscode.commands.registerCommand(`${prefix}.moveResultsToNewWindow`, () => this.visualizer.moveToNewWindow()),
            vscode.commands.registerCommand(`${prefix}.openLatestInstance`, () => this.openLatestInstance())
        ];
    }

    async stop(): Promise<void> {
        await this.traceCheckProgram.dispose();
        await this.server.client.stop();
        this.java?.dispose();
    }

    private addOutput(output: OutputMessage): void {
        if (!this.history.isRunning)
            this.visualizer.showResults();
        const wasRunning = this.history.isRunning;
        this.history.add(output);
        this.visualizer.results.update();
        if (wasRunning && !this.history.isRunning)
            this.replaceShownInstance();
    }

    private async checkTraces(check: TraceCheck, modelFile: string, resultsOfEnd: (end: ProgramEnd) => TraceCheckResults): Promise<void> {
        this.history.startTraceCheck(check.title, check.activity);
        this.visualizer.showResults();
        this.history.completeTraceCheck(resultsOfEnd(await this.traceCheckProgram.run(check, modelFile)), check.hasCardPerFormula);
        this.visualizer.results.update();
        this.replaceShownInstance();
    }

    /** After a run, an open instance of an earlier run would look like a result of this one. */
    private replaceShownInstance(): void {
        if (!this.visualizer.hasInstance)
            return;
        const link = this.history.linkAfter(this.visualizer.results.link);
        if (link)
            this.openResult(link);
        else
            this.visualizer.closeInstance();
    }

    private async stopRun(): Promise<void> {
        if (this.traceCheckProgram.isRunning)
            this.traceCheckProgram.stop();
        else
            await this.server.stopRun();
    }

    private abandonRun(): void {
        // A trace check does not need the language server.
        if (this.traceCheckProgram.isRunning)
            return;
        this.history.abandonRun('The language server stopped.');
        this.visualizer.results.update();
    }

    private openResult(link: string): void {
        const isInstance = link.startsWith(RunHistory.instanceLinkStart);
        if (isInstance)
            this.visualizer.results.markLink(link);
        // Java's server opens the visualizer of Java Alloy.
        if (isInstance && !this.server.usesJava)
            this.visualizer.openInstance(link);
        else
            void this.server.openResult(link);
    }

    private openLatestInstance(): void {
        if (this.history.latestInstance) {
            this.visualizer.takeFocus();
            this.openResult(this.history.latestInstance);
        } else
            void vscode.window.showInformationMessage('No run in this session has found an instance yet.');
    }

    private openModelInJavaAlloy(): void {
        const jar = Settings.javaAlloyJar;
        const document = vscode.window.activeTextEditor?.document;
        if (this.java)
            this.java.openEditor(document?.languageId === 'alloy' ? document.fileName : undefined);
        else
            void vscode.window.showInformationMessage(jar ? 'Reload the window to use the setting vet.javaAlloyJar.'
                : 'Set vet.javaAlloyJar to the jar of Java Alloy first.');
    }

    private applySettings(change: vscode.ConfigurationChangeEvent): void {
        if (change.affectsConfiguration(Settings.modernThemeName))
            this.visualizer.applyTheme();
        if (change.affectsConfiguration(Settings.runLinkPlaceName))
            this.links.refresh(this.server.client);
    }
}
