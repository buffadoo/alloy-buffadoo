import { readdir } from 'fs/promises';
import * as path from 'path';
import * as vscode from 'vscode';
import { ModelCommands } from '../runs/modelCommands';
import { LanguageServer } from '../server/languageServer';
import { TraceCheck } from '../traceChecks/traceCheck';
import {
    TlaModel, checkOfModel, checkOfRandomTraces, checkOfTlaClosure, checkOfTlaReachability, definitionsWithoutParameters
} from './tlaChecks';
import { TlaLinks } from './tlaLinks';
import { TlaModelFiles, modelFilesOf } from './tlaModelFiles';

/** The commands of the command palette that check the TLA+ module in the editor. */
export class TlaCommands {
    static readonly languageId = 'tlaplus';

    constructor(
        private readonly server: LanguageServer,
        private readonly models: ModelCommands,
        private readonly runCheck: (check: TraceCheck, moduleFile: string) => Promise<void>
    ) { }

    register(): vscode.Disposable[] {
        return [
            vscode.languages.registerCodeLensProvider({ scheme: 'file', language: TlaCommands.languageId }, new TlaLinks()),
            vscode.commands.registerCommand('vet.tla.checkModel', () => this.check(async model => checkOfModel(model))),
            vscode.commands.registerCommand('vet.tla.simulateModel', () => this.check(async model => checkOfRandomTraces(model))),
            vscode.commands.registerCommand('vet.tla.checkReachability', () => this.checkReachability()),
            vscode.commands.registerCommand('vet.tla.checkClosure', () => this.checkClosure())
        ];
    }

    /** Whether the editor shows a TLA+ module. */
    private get isShown(): boolean {
        return vscode.window.activeTextEditor?.document.languageId === TlaCommands.languageId;
    }

    private checkClosure(): Promise<void> {
        return this.check(async model => checkOfTlaClosure(model));
    }

    private checkReachability(): Promise<void> {
        return this.check(async (model, document) => {
            const predicate = await this.askPredicate(document);
            return predicate ? checkOfTlaReachability(model, predicate) : undefined;
        });
    }

    private async check(checkOf: (model: TlaModel, document: vscode.TextDocument) => Promise<TraceCheck | undefined>): Promise<void> {
        const document = vscode.window.activeTextEditor?.document;
        if (!document || !this.isShown || document.isUntitled) {
            void vscode.window.showInformationMessage('Open a saved TLA+ module first.');
            return;
        }
        const files = modelFilesOf(document.fileName) ?? await this.askConfiguration(document.fileName);
        if (!files)
            return;
        const { moduleFile, configurationFile } = files;
        const check = await checkOf({ module: path.basename(document.fileName, '.tla'), configurationFile }, document);
        if (check)
            await this.models.run(() => this.runCheck(check, moduleFile));
    }

    /** The module with the configuration file that the user chooses. */
    private async askConfiguration(moduleFile: string): Promise<TlaModelFiles | undefined> {
        const folder = path.dirname(moduleFile);
        const files = (await readdir(folder)).filter(name => name.endsWith('.cfg'));
        if (files.length === 0) {
            void vscode.window.showInformationMessage(
                `There is no configuration file ${path.basename(moduleFile, '.tla')}.cfg. It names the behaviour of the model and the formulas to check.`);
            return undefined;
        }
        const chosen = await vscode.window.showQuickPick(files, { title: 'The configuration file', placeHolder: 'Which file says what to check?' });
        return chosen ? { moduleFile, configurationFile: path.join(folder, chosen) } : undefined;
    }

    private async askPredicate(document: vscode.TextDocument): Promise<string | undefined> {
        const symbols = await this.server.symbolsOf(document.uri);
        const names = definitionsWithoutParameters(document.getText(), symbols.map(({ name, kind, location: { range: { start } } }) =>
            ({ name, kind, offset: document.offsetAt(new vscode.Position(start.line, start.character)) })));
        const title = 'Reachability: the predicate to reach', prompt = 'Can this predicate still be reached from every state?';
        return names.length > 0 ? vscode.window.showQuickPick(names, { title, placeHolder: prompt, ignoreFocusOut: true })
            : vscode.window.showInputBox({ title, prompt, ignoreFocusOut: true });
    }
}
