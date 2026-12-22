export type TraceCheckOutcome = 'holds' | 'doesNotHold' | 'noVerdict' | 'stopped';

export interface TraceCheckResult {
    outcome: TraceCheckOutcome;
    text: string;
    /** The states of the counterexample, or an empty text. */
    states: string;
}

/** What the alloy program wrote during a trace check, and its exit code, which a stopped program does not have. */
export interface ProgramEnd {
    exitCode: number | null;
    output: string;
    errors: string;
}

/** The program ends with 0 when the check holds, with 2 when it does not, and with 1 when it has no verdict. */
export function resultOf({ exitCode, output, errors }: ProgramEnd): TraceCheckResult {
    if (exitCode === null)
        return { outcome: 'stopped', text: '', states: '' };
    if (exitCode !== 0 && exitCode !== 2)
        return { outcome: 'noVerdict', text: errorText(errors), states: '' };
    const [verdict, ...states] = output.trimEnd().split('\n');
    return { outcome: exitCode === 0 ? 'holds' : 'doesNotHold', text: verdict + warningText(errors), states: states.join('\n') };
}

/** The warnings about the scope, which the program writes after the verdict. */
function warningText(errors: string): string {
    const warnings = errors.replace(/^Warnings?\n/, '').replace(/^\s*\d+\. /gm, '').trim();
    return warnings && `\nWarning: ${warnings}`;
}

/** The errors without the heading and the number that the program puts before them. */
function errorText(errors: string): string {
    return errors.replace(/^Errors?\n/, '').replace(/^\s*\d+\. (No verdict: )?/gm, '').trim();
}
