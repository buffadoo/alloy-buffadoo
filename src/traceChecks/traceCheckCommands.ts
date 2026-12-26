import * as vscode from 'vscode';
import { ModelCommands } from '../runs/modelCommands';
import { LanguageServer } from '../server/languageServer';
import { TlaCommands } from '../tla/tlaCommands';
import { ModelNames } from './modelNames';
import { TraceCheck, checkOfClosure, checkOfReachability, checkOfRefinement } from './traceCheck';
import { TraceCheckQuestions } from './traceCheckQuestions';

/** Asks for the choices of a check, starting from those of the check before it. */
type Question<Choices> = (questions: TraceCheckQuestions, previous?: Choices) => Promise<Choices | undefined>;

/** The commands of the command palette that check all traces of the model in the editor. */
export class TraceCheckCommands {
    constructor(
        private readonly server: LanguageServer,
        private readonly models: ModelCommands,
        private readonly tla: TlaCommands,
        private readonly choices: vscode.Memento,
        private readonly listVariables: (modelFile: string) => Promise<string[]>,
        private readonly runCheck: (check: TraceCheck, modelFile: string) => Promise<void>
    ) { }

    register(): vscode.Disposable[] {
        return [
            vscode.commands.registerCommand('alloyBuffadoo.checkRefinement', () => this.check('refinement',
                (questions, previous) => questions.askRefinement(previous), checkOfRefinement)),
            vscode.commands.registerCommand('alloyBuffadoo.checkReachability', () => this.tla.isShown ? this.tla.checkReachability() : this.check('reachability',
                (questions, previous) => questions.askReachability(previous), checkOfReachability)),
            vscode.commands.registerCommand('alloyBuffadoo.checkClosure', () => this.tla.isShown ? this.tla.checkClosure() : this.check('closure',
                (questions, previous) => questions.askClosure(previous), checkOfClosure))
        ];
    }

    private check<Choices>(kind: string, ask: Question<Choices>, checkOf: (choices: Choices) => TraceCheck): Promise<void> {
        return this.models.withModel(async ({ document }) => {
            const names = document.languageId === 'alloy' ? await this.namesOf(document) : undefined;
            if (!names?.predicates.length) {
                void vscode.window.showInformationMessage(
                    'A trace check needs an Alloy file without errors that has a predicate without parameters.');
                return;
            }
            const key = `${kind} ${document.uri}`;
            const choices = await ask(new TraceCheckQuestions(names), this.choices.get<Choices>(key));
            if (!choices)
                return;
            await this.choices.update(key, choices);
            await this.models.run(() => this.runCheck(checkOf(choices), document.fileName));
        });
    }

    /** Returns no names when the model has an error. */
    private async namesOf(document: vscode.TextDocument): Promise<ModelNames | undefined> {
        await this.models.saveModels();
        const variables = await this.listVariables(document.fileName).catch(() => undefined);
        const symbols = await this.server.symbolsOf(document.uri);
        return variables && new ModelNames(document.getText(), symbols.map(({ name, kind, location: { range: { start } } }) =>
            ({ name, kind, offset: document.offsetAt(new vscode.Position(start.line, start.character)) })), variables);
    }
}
