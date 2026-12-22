import * as vscode from 'vscode';
import { LanguageServer } from '../server/languageServer';
import { RunLinks } from '../server/runLinks';
import { RunTarget, allCommandsOf } from '../server/runTarget';
import { CommandTitles } from './commandTitles';
import { RunHistory } from './runHistory';

const modelLanguages = ['alloy', 'markdown'];

/** The commands of the command palette that run the commands of the model in the editor. */
export class ModelCommands {
    constructor(private readonly server: LanguageServer, private readonly history: RunHistory,
        private readonly stop: () => Promise<void>) { }

    register(): vscode.Disposable[] {
        const actions: { [name: string]: (...parameters: any[]) => unknown } = {
            [RunLinks.commandName]: (...target: RunTarget) => this.runTarget(target),
            'alloyBuffadoo.runCommandAtCursor': () => this.runAtCursor(),
            'alloyBuffadoo.runAllCommands': () => this.withModel(({ document }) =>
                this.runTarget(allCommandsOf(document.uri.toString()))),
            'alloyBuffadoo.chooseCommandToRun': () => this.chooseAndRun(),
            'alloyBuffadoo.runLatestCommandAgain': () => this.withModel(({ document }) =>
                this.runCommands(document.uri.toString(), () => this.server.runLatest(document.uri.toString()))),
            'alloyBuffadoo.showMetamodel': () => this.withModel(({ document }) =>
                this.run(() => this.server.showMetamodel(document.uri.toString()))),
            'alloyBuffadoo.stopRun': () => this.stop()
        };
        return Object.entries(actions).map(([name, action]) => vscode.commands.registerCommand(name, action, this));
    }

    async withModel(action: (editor: vscode.TextEditor) => Promise<void>): Promise<void> {
        const editor = vscode.window.activeTextEditor;
        if (editor && modelLanguages.includes(editor.document.languageId) && !editor.document.isUntitled)
            await action(editor);
        else
            void vscode.window.showInformationMessage('Open a saved Alloy model first.');
    }

    private runAtCursor(): Promise<void> {
        return this.withModel(async ({ document, selection }) => {
            const target = await this.server.commandAt(document.uri.toString(), selection.active);
            if (target)
                await this.runTarget(target);
            else
                void vscode.window.showInformationMessage('There is no run or check command at the cursor.');
        });
    }

    private chooseAndRun(): Promise<void> {
        return this.withModel(async ({ document }) => {
            const commands = await this.server.commandsOf(document.uri.toString());
            const choice = await vscode.window.showQuickPick(
                commands.map(({ title, target }) => ({ label: title, description: `line ${target[2] + 1}`, target })),
                { title: 'Alloy commands', placeHolder: 'Run which command?' });
            if (choice)
                await this.runTarget(choice.target);
        });
    }

    private runTarget(target: RunTarget): Promise<void> {
        return this.runCommands(target[0], () => this.server.run(target));
    }

    private runCommands(uri: string, start: () => Promise<void>): Promise<void> {
        return this.run(async () => {
            this.history.titles = await this.titlesOf(uri);
            await start();
        });
    }

    /** Commands get the titles of Alloy when the server does not give their places. */
    private async titlesOf(uri: string): Promise<CommandTitles> {
        try {
            const document = await vscode.workspace.openTextDocument(vscode.Uri.parse(uri));
            const ranges = await this.server.commandRangesOf(uri);
            return new CommandTitles(ranges.map(range => document.getText(range)));
        } catch {
            return new CommandTitles();
        }
    }

    /** Saves the models, because Alloy reads them from their files, and runs one thing at a time. */
    async run(start: () => Promise<void>): Promise<void> {
        if (this.history.isRunning) {
            const answer = await vscode.window.showInformationMessage('Alloy is still running a command.', 'Stop It');
            if (answer)
                await this.stop();
            return;
        }
        for (const document of vscode.workspace.textDocuments)
            if (document.isDirty && !document.isUntitled && modelLanguages.includes(document.languageId))
                await document.save();
        try {
            await start();
        } catch {
            const answer = await vscode.window.showErrorMessage(
                'Alloy cannot run the model, because it has errors.', 'Show Problems');
            if (answer)
                await vscode.commands.executeCommand('workbench.actions.view.problems');
        }
    }
}
