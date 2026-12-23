import * as vscode from 'vscode';
import { ModelNames } from './modelNames';
import { Closure, Reachability, Refinement } from './traceCheck';

type Traces = Pick<Reachability, 'within' | 'scope'>;

interface NameQuestion {
    title: string;
    placeHolder: string;
    names: string[];
    previous?: string;
}

const allTraces = 'All traces of the model';
// The questions stay open while the user looks at the model.
const ignoreFocusOut = true;
const scopeCharacters = /^[\w ,./':]*$/;

/** The choices of the user for a trace check of a model, starting from those of the check before it. */
export class TraceCheckQuestions {
    constructor(private readonly names: ModelNames) { }

    async askRefinement(previous: Partial<Refinement> = {}): Promise<Refinement | undefined> {
        const pair = await this.askRefinedPredicates(previous);
        const hidden = pair && await this.askHidden(pair.abstract, previous);
        const scope = hidden && await this.askScope(previous);
        return pair && hidden && scope !== undefined ? { ...pair, hidden, scope } : undefined;
    }

    async askReachability(previous: Partial<Reachability> = {}): Promise<Reachability | undefined> {
        const predicate = await this.choose({
            title: 'Reachability: the predicate to reach', placeHolder: 'Can this predicate still be reached from every state?',
            names: this.names.predicates, previous: previous.predicate
        });
        const traces = predicate && await this.askTraces('Reachability', predicate, previous);
        return traces ? { predicate, ...traces } : undefined;
    }

    async askClosure(previous: Partial<Closure> = {}): Promise<Closure | undefined> {
        const fairness = await this.choose({
            title: 'Machine closure: the fairness predicate', placeHolder: 'Can every start of a trace go on to satisfy this predicate?',
            names: this.names.predicates, previous: previous.fairness
        });
        const traces = fairness && await this.askTraces('Machine closure', fairness, previous);
        return traces ? { fairness, ...traces } : undefined;
    }

    private async askRefinedPredicates(previous: Partial<Refinement>): Promise<Pick<Refinement, 'concrete' | 'abstract'> | undefined> {
        const { predicates } = this.names;
        const concrete = await this.choose({
            title: 'Refinement: the detailed predicate', placeHolder: 'Every trace of this predicate must be a trace of the other one',
            names: predicates, previous: previous.concrete
        });
        const abstract = concrete && await this.choose({
            title: `Refinement: the predicate that ${concrete} refines`, placeHolder: 'The predicate that allows more traces',
            names: predicates.filter(name => name !== concrete), previous: previous.abstract
        });
        return abstract ? { concrete, abstract } : undefined;
    }

    /** Asks for the traces that a check of the predicate examines, and their scope. */
    private async askTraces(check: string, predicate: string, previous: Partial<Traces>): Promise<Traces | undefined> {
        const within = await this.choose({
            title: `${check}: the traces to examine`, placeHolder: 'Which traces?',
            names: [allTraces, ...this.names.predicates.filter(name => name !== predicate)], previous: previous.within
        });
        const scope = within && await this.askScope(previous);
        return within && scope !== undefined ? { within: within === allTraces ? '' : within, scope } : undefined;
    }

    /** The previous choice comes first, so that Enter takes it. */
    private choose({ title, placeHolder, names, previous }: NameQuestion): Thenable<string | undefined> {
        const sorted = [...names].sort((a, b) => Number(b === previous) - Number(a === previous));
        return vscode.window.showQuickPick(sorted, { title, placeHolder, ignoreFocusOut });
    }

    private async askHidden(abstract: string, { hidden = [] }: Partial<Refinement>): Promise<string[] | undefined> {
        const { variables } = this.names;
        if (variables.length === 0)
            return [];
        const chosen = await vscode.window.showQuickPick(
            variables.map(label => ({ label, picked: hidden.includes(label) })), {
                title: `Refinement: the variables of ${abstract} to hide`,
                placeHolder: 'Select what the comparison leaves out, or nothing', canPickMany: true, ignoreFocusOut
            });
        return chosen?.map(({ label }) => label);
    }

    private askScope({ scope = '' }: Partial<Traces>): Thenable<string | undefined> {
        return vscode.window.showInputBox({
            title: 'Scope', value: scope, ignoreFocusOut,
            prompt: 'As after "for" in a command. Leave it empty for the default scope.',
            placeHolder: '3 but exactly 2 Light',
            validateInput: text => scopeCharacters.test(text) ? undefined : 'This is not a scope.'
        }).then(text => text?.trim());
    }
}
