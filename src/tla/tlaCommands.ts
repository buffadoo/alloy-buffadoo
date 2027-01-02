import * as path from 'path';
import * as vscode from 'vscode';
import { ModelCommands } from '../runs/modelCommands';
import { LanguageServer } from '../server/languageServer';
import { Settings } from '../settings';
import { TraceCheck } from '../traceChecks/traceCheck';
import {
    TlaModel, checkOfModel, checkOfRandomTraces, checkOfTlaClosure, checkOfTlaReachability, definitionsWithoutParameters
} from './tlaChecks';
import { TlaLinks } from './tlaLinks';
import { TlaModelFiles, filesWith, isTlaConfiguration, modelFilesOf, modelFilesOfConfiguration } from './tlaModelFiles';
import { sideEffectGuardFor } from './tlaSideEffects';

/** The condition in package.json that shows the commands for a configuration file. */
const configurationCondition = 'vet.tla.isConfigurationFile';

/** The commands of the command palette that check the TLA+ module, or the module of the configuration file, in the editor. */
export class TlaCommands {
    static readonly languageId = 'tlaplus';

    constructor(
        private readonly server: LanguageServer,
        private readonly models: ModelCommands,
        private readonly runCheck: (check: TraceCheck, moduleFile: string) => Promise<void>
    ) { }

    register(): vscode.Disposable[] {
        this.showCommands();
        return [
            vscode.window.onDidChangeActiveTextEditor(() => this.showCommands()),
            vscode.languages.registerCodeLensProvider(
                [{ scheme: 'file', language: TlaCommands.languageId }, { scheme: 'file', pattern: '**/*.cfg' }], new TlaLinks()),
            vscode.commands.registerCommand('vet.tla.checkModel', () => this.check(async model => checkOfModel(model))),
            vscode.commands.registerCommand('vet.tla.simulateModel', () => this.check(async model => checkOfRandomTraces(model))),
            vscode.commands.registerCommand('vet.tla.checkReachability', () => this.checkReachability()),
            vscode.commands.registerCommand('vet.tla.checkClosure', () => this.checkClosure())
        ];
    }

    private showCommands(): void {
        const document = vscode.window.activeTextEditor?.document;
        void vscode.commands.executeCommand('setContext', configurationCondition, !!document && isTlaConfiguration(document.fileName));
    }

    private checkClosure(): Promise<void> {
        return this.check(async model => checkOfTlaClosure(model));
    }

    private checkReachability(): Promise<void> {
        return this.check(async (model, moduleFile) => {
            const predicate = await this.askPredicate(await vscode.workspace.openTextDocument(moduleFile));
            return predicate ? checkOfTlaReachability(model, predicate) : undefined;
        });
    }

    private async check(checkOf: (model: TlaModel, moduleFile: string) => Promise<TraceCheck | undefined>): Promise<void> {
        const document = vscode.window.activeTextEditor?.document;
        const isConfiguration = !!document && isTlaConfiguration(document.fileName);
        if (!document || document.isUntitled || !(isConfiguration || document.languageId === TlaCommands.languageId)) {
            void vscode.window.showInformationMessage('Open a saved TLA+ module or its configuration file first.');
            return;
        }
        const files = isConfiguration ? modelFilesOfConfiguration(document.fileName) ?? await this.askModule(document.fileName)
            : modelFilesOf(document.fileName) ?? await this.askConfiguration(document.fileName);
        if (!files)
            return;
        const { moduleFile, configurationFile } = files, openModule = isConfiguration ? moduleFile : document.fileName;
        const check = await checkOf({ module: path.basename(openModule, '.tla'), configurationFile }, openModule);
        if (check)
            await this.models.run(async () => {
                if (await this.confirmSideEffects(moduleFile))
                    await this.runCheck(check, moduleFile);
            });
    }

    /** Asks before running a model that imports modules that can run programs or use files. */
    private async confirmSideEffects(moduleFile: string): Promise<boolean> {
        const decision = sideEffectGuardFor(moduleFile, {
            isTrusted: vscode.workspace.isTrusted,
            confirmSideEffects: Settings.tlaConfirmSideEffects
        });
        if (decision.action === 'allow')
            return true;
        const modelFile = path.basename(moduleFile), modules = decision.modules.join(', ');
        if (decision.action === 'block') {
            await vscode.window.showWarningMessage(
                `Cannot run ${modelFile} in an untrusted workspace.`,
                { modal: true, detail: `${modelFile} imports ${modules}, which can run programs, read files or change files. Trust the workspace to run this model.` },
                'OK');
            return false;
        }
        const answer = await vscode.window.showWarningMessage(
            `${modelFile} can run programs or change files.`,
            { modal: true, detail: `${modelFile} imports ${modules}. These modules can run external programs, read files and write files on your computer. Only run this model if you trust it.` },
            'Run', 'Cancel');
        return answer === 'Run';
    }

    /** The module with the configuration file that the user chooses. */
    private async askConfiguration(moduleFile: string): Promise<TlaModelFiles | undefined> {
        const folder = path.dirname(moduleFile);
        const files = filesWith('.cfg', folder);
        if (files.length === 0) {
            void vscode.window.showInformationMessage(
                `There is no configuration file ${path.basename(moduleFile, '.tla')}.cfg. It names the behaviour of the model and the formulas to check.`);
            return undefined;
        }
        const chosen = await vscode.window.showQuickPick(files, { title: 'The configuration file', placeHolder: 'Which file says what to check?' });
        return chosen ? { moduleFile, configurationFile: path.join(folder, chosen) } : undefined;
    }

    /** The module that the user chooses for the configuration file. */
    private async askModule(configurationFile: string): Promise<TlaModelFiles | undefined> {
        const folder = path.dirname(configurationFile);
        const chosen = await vscode.window.showQuickPick(filesWith('.tla', folder), { title: 'The module', placeHolder: 'Which module does this file configure?' });
        return chosen ? { moduleFile: path.join(folder, chosen), configurationFile } : undefined;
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
