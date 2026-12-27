/** An error is a value that the model does not have, which the check finds in a state. */
export type TraceCheckOutcome = 'noCounterexample' | 'counterexample' | 'error' | 'example' | 'noVerdict' | 'stopped';

/** The step of a counterexample that the coarse model does not allow. */
export interface ForbiddenStep {
    /** The state before the step. */
    before: number;
    /** The predicate of the coarse model. */
    predicate: string;
}

export interface TraceCheckResult {
    /** The formula that the result is about, when the check has a card for each formula. */
    formula?: string;
    outcome: TraceCheckOutcome;
    text: string;
    /** The file with the counterexample or the example as a trace for the visualizer. */
    traceFile?: string;
    forbiddenStep?: ForbiddenStep;
    /** The states of the counterexample, or an empty text. */
    states: string;
}

/** What the alloy program wrote during a trace check, and its exit code, which a stopped program does not have. */
export interface ProgramEnd {
    exitCode: number | null;
    output: string;
    errors: string;
    traceFile?: string;
    /** The file with a behaviour of a model without a counterexample. */
    exampleFile?: string;
}

/** The program ends with 0 when it finds no counterexample, with 2 when it finds one, and with 1 when it has no verdict. */
export function resultOf({ exitCode, output, errors, traceFile }: ProgramEnd): TraceCheckResult {
    if (exitCode === null)
        return { outcome: 'stopped', text: '', states: '' };
    if (exitCode !== 0 && exitCode !== 2)
        return { outcome: 'noVerdict', text: errorText(errors), states: '' };
    const [verdict, ...states] = output.trimEnd().split('\n');
    const result: TraceCheckResult = { outcome: exitCode === 0 ? 'noCounterexample' : 'counterexample', text: verdict + warningText(errors), states: states.join('\n') };
    return traceFile ? { ...result, traceFile, forbiddenStep: forbiddenStepIn(verdict) } : result;
}

/** The results of a check, each for one card, and what the run says about all of them. */
export interface TraceCheckResults {
    results: TraceCheckResult[];
    notes: string[];
    /** The text that the model prints. */
    printed?: string;
}

/** The step that a verdict such as "Coarse does not allow step 3 of this trace of Detailed." names. */
function forbiddenStepIn(verdict: string): ForbiddenStep | undefined {
    const found = /^(\S+) does not allow step (\d+) of/.exec(verdict);
    return found ? { predicate: found[1], before: Number(found[2]) - 1 } : undefined;
}

/** The warnings about the scope, which the program writes after the verdict. */
function warningText(errors: string): string {
    const warnings = warningsIn(errors);
    return warnings && `\nWarning: ${warnings}`;
}

/** The warnings without the heading and the number that the program puts before them. */
export function warningsIn(errors: string): string {
    return errors.replace(/^Warnings?\n/, '').replace(/^\s*\d+\. /gm, '').trim();
}

/** The errors without the heading and the number that the program puts before them. */
function errorText(errors: string): string {
    return errors.replace(/^Errors?\n/, '').replace(/^\s*\d+\. (No verdict: )?/gm, '').trim();
}
