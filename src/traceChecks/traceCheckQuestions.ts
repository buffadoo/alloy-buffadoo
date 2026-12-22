import * as vscode from 'vscode';
import { ModelNames } from './modelNames';
import { Closure, Reachability, Refinement } from './traceCheck';

type Traces = Pick<Reachability, 'within' | 'scope'>;

const allTraces = 'All traces of the model';
// The questions stay open while the user looks at the model.
const ignoreFocusOut = true;
const scopeCharacters = /^[\w ,./':]*$/;

/** The choices of the user for a trace check of a model, starting from those of the check before it. */
export class TraceCheckQuestions {
    constructor(private readonly names: ModelNames) { }

    async askRefinement(previous?: Refinement): Promise<Refinement | undefined> {
        const { predicates, variables } = this.names;
        const concrete = await this.choose('Refinement: the detailed predicate',
            'Every trace of this predicate must be a trace of the other one', predicates, previous?.concrete);
        if (!concrete)
            return undefined;
        const abstract = await this.choose(`Refinement: the predicate that ${concrete} refines`,
            'The predicate that allows more traces', predicates.filter(name => name !== concrete), previous?.abstract);
        if (!abstract)
            return undefined;
        const hidden = variables.length > 0 ? await this.chooseHidden(abstract, variables, previous?.hidden) : [];
        const scope = hidden && await this.askScope(previous?.scope);
        return hidden && scope !== undefined ? { concrete, abstract, hidden, scope } : undefined;
    }

    async askReachability(previous?: Reachability): Promise<Reachability | undefined> {
        const predicate = await this.choose('Reachability: the predicate to reach',
            'Can this predicate still be reached from every state?', this.names.predicates, previous?.predicate);
        const traces = predicate && await this.askTraces('Reachability', predicate, previous);
        return traces ? { predicate, ...traces } : undefined;
    }

    async askClosure(previous?: Closure): Promise<Closure | undefined> {
        const fairness = await this.choose('Machine closure: the fairness predicate',
            'Can every start of a trace go on to satisfy this predicate?', this.names.predicates, previous?.fairness);
        const traces = fairness && await this.askTraces('Machine closure', fairness, previous);
        return traces ? { fairness, ...traces } : undefined;
    }

    /** Asks for the traces that a check of the predicate examines, and their scope. */
    private async askTraces(check: string, predicate: string, previous?: Traces): Promise<Traces | undefined> {
        const within = await this.choose(`${check}: the traces to examine`, 'Which traces?',
            [allTraces, ...this.names.predicates.filter(name => name !== predicate)], previous?.within);
        const scope = within && await this.askScope(previous?.scope);
        return within && scope !== undefined ? { within: within === allTraces ? '' : within, scope } : undefined;
    }

    /** The previous choice comes first, so that Enter takes it. */
    private choose(title: string, placeHolder: string, names: string[], previous?: string): Thenable<string | undefined> {
        const sorted = [...names].sort((a, b) => Number(b === previous) - Number(a === previous));
        return vscode.window.showQuickPick(sorted, { title, placeHolder, ignoreFocusOut });
    }

    private async chooseHidden(abstract: string, variables: string[], previous: string[] = []): Promise<string[] | undefined> {
        const chosen = await vscode.window.showQuickPick(
            variables.map(label => ({ label, picked: previous.includes(label) })), {
                title: `Refinement: the variables of ${abstract} to hide`,
                placeHolder: 'Select what the comparison leaves out, or nothing', canPickMany: true, ignoreFocusOut
            });
        return chosen?.map(({ label }) => label);
    }

    private askScope(previous = ''): Thenable<string | undefined> {
        return vscode.window.showInputBox({
            title: 'Scope', value: previous, ignoreFocusOut,
            prompt: 'As after "for" in a command. Leave it empty for the default scope.',
            placeHolder: '3 but exactly 2 Light',
            validateInput: text => scopeCharacters.test(text) ? undefined : 'This is not a scope.'
        }).then(text => text?.trim());
    }
}
