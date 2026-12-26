import * as vscode from 'vscode';
import {
    CodeLens, LanguageClient, LanguageClientOptions, Middleware, ServerOptions, State, SymbolInformation
} from 'vscode-languageclient/node';
import { Settings } from '../settings';
import { RequestedInstance } from '../visualizer/requestedInstance';
import { alloyProgram } from './alloyProgram';
import { JavaAlloy } from './javaAlloy';
import { RunTarget } from './runTarget';
import { UnwrappedParameter } from './unwrappedParameter';

interface ListedCommand {
    title: string;
    command: { arguments: RunTarget };
}

/** The language server of Alloy and the requests that this extension sends to it. */
export class LanguageServer {
    readonly client: LanguageClient;
    readonly usesJava: boolean;
    private listedCommands: ListedCommand[] = [];

    constructor(context: vscode.ExtensionContext, java: JavaAlloy | undefined, middleware: Middleware) {
        this.usesJava = Settings.useJavaLanguageServer && java !== undefined;
        const serverOptions: ServerOptions = this.usesJava && java ? () => java.startLanguageServer() : { command: alloyProgram(context), args: ['ls'] };
        const clientOptions: LanguageClientOptions = {
            documentSelector: [
                ...['alloy', 'markdown'].map(language => ({ scheme: 'file', language })),
                // Java's server does not know TLA+. Other programs also have files with the extension cfg.
                ...(this.usesJava ? [] : ['**/*.tla', '**/*.cfg'].map(pattern => ({ scheme: 'file', pattern })))
            ],
            // A model that a command can run then has no errors in the editor. Java's server ignores the option.
            initializationOptions: { resolvesNamesAsCommands: true },
            // The server uses the settings of a run, such as alloy.solver. Java's server ignores them.
            synchronize: { configurationSection: 'alloy' },
            middleware
        };
        this.client = new LanguageClient('alloy', 'Alloy', serverOptions, clientOptions);
        this.client.onNotification('alloy/commandsListResult', (list: { commands: ListedCommand[] }) => {
            this.listedCommands = list.commands;
        });
    }

    onStopped(action: () => void): vscode.Disposable {
        return this.client.onDidChangeState(change => {
            if (change.newState === State.Stopped)
                action();
        });
    }

    run(target: RunTarget): Promise<void> {
        return this.client.sendRequest('ExecuteAlloyCommand', new UnwrappedParameter(target));
    }

    runLatest(uri: vscode.Uri): Promise<void> {
        return this.client.sendRequest('ExecuteLatestAlloyCommand', new UnwrappedParameter([uri.toString()]));
    }

    stopRun(): Promise<void> {
        return this.client.sendRequest('StopExecution');
    }

    showMetamodel(uri: vscode.Uri): Promise<void> {
        return this.client.sendRequest('ShowMetamodel', new UnwrappedParameter([uri.toString()]));
    }

    /** Opens the instance or marks the unsat core that a link of a result names. */
    openResult(link: string): Promise<void> {
        return this.client.sendNotification('OpenModel', new UnwrappedParameter(link));
    }

    /** Opens an instance and does the actions of the client before it shows it, which Java's server cannot. */
    openInstance(requested: RequestedInstance): Promise<void> {
        return this.client.sendNotification('OpenModel', requested);
    }

    /** The commands of a model with their titles. The server sends the list before it answers the request. */
    async commandsOf(uri: vscode.Uri): Promise<{ title: string, target: RunTarget }[]> {
        this.listedCommands = [];
        await this.client.sendRequest('ListAlloyCommands', new UnwrappedParameter(uri.toString()));
        return this.listedCommands.map(({ title, command }) => ({ title, target: command.arguments }));
    }

    /** The names of a model, or nothing for a model with errors. */
    async symbolsOf(uri: vscode.Uri): Promise<SymbolInformation[]> {
        return await this.client.sendRequest<SymbolInformation[] | null>(
            'textDocument/documentSymbol', { textDocument: { uri: uri.toString() } }) ?? [];
    }

    /** The ranges of the commands of a model, in the order of the commands. */
    async commandRangesOf(uri: vscode.Uri): Promise<vscode.Range[]> {
        const lenses = await this.runLensesOf(uri);
        return lenses.map(({ range }) => this.client.protocol2CodeConverter.asRange(range));
    }

    async commandAt(uri: vscode.Uri, position: vscode.Position): Promise<RunTarget | undefined> {
        const lenses = await this.runLensesOf(uri);
        const lens = lenses.find(({ range }) => position.line >= range.start.line && position.line <= range.end.line
            && this.client.protocol2CodeConverter.asRange(range).contains(position))
            ?? lenses.find(({ range }) => range.start.line === position.line);
        return lens?.command?.arguments as RunTarget | undefined;
    }

    private runLensesOf(uri: vscode.Uri): Promise<CodeLens[]> {
        return this.client.sendRequest('textDocument/codeLens', { textDocument: { uri: uri.toString() } });
    }
}
