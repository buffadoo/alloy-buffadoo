import { ListedName } from '../traceChecks/modelNames';
import { TraceCheck } from '../traceChecks/traceCheck';
import { ProgramEnd, TraceCheckOutcome, TraceCheckResult, TraceCheckResults, resultOf, warningsIn } from '../traceChecks/traceCheckResult';

/** A TLA+ module and the configuration file that says what to check. */
export interface TlaModel {
    module: string;
    configurationFile: string;
}

/** The verdict of the alloy program on a TLA+ model. */
interface TlaVerdict {
    formulas: { name: string, outcome: 'noCounterexample' | 'counterexample' | 'error' | 'notFinished', text: string }[];
    /** What the user must know first. */
    introduction: string;
    /** The states of the counterexample, or those before the error. */
    states: string;
    /** What the program explored. */
    summary: string;
}

const definitionKind = 12;
const outcomes: Record<TlaVerdict['formulas'][0]['outcome'], TraceCheckOutcome> =
    { noCounterexample: 'noCounterexample', counterexample: 'counterexample', error: 'error', notFinished: 'stopped' };

function checkWith(command: string[], { configurationFile }: TlaModel): Pick<TraceCheck, 'parameters' | 'writesTrace'> {
    return { parameters: [...command, '--json', '-c', configurationFile], writesTrace: true };
}

export function checkOfModel(model: TlaModel): TraceCheck {
    return { title: `Check ${model.module}`, activity: 'Exploring all states...', hasCardPerFormula: true, writesExample: true, ...checkWith(['exec'], model) };
}

export function checkOfRandomTraces(model: TlaModel): TraceCheck {
    return { title: `Simulate ${model.module}`, activity: 'Making random traces...', hasCardPerFormula: true, writesExample: true, ...checkWith(['simulate'], model) };
}

export function checkOfTlaReachability(model: TlaModel, predicate: string): TraceCheck {
    return { title: `${predicate} stays reachable`, activity: 'Exploring all states...', ...checkWith(['reach', '-p', predicate], model) };
}

export function checkOfTlaClosure(model: TlaModel): TraceCheck {
    return { title: `The fairness of ${model.module} is machine-closed`, activity: 'Exploring all states...', ...checkWith(['closure'], model) };
}

/** The definitions without parameters, which can be a predicate. */
export function definitionsWithoutParameters(text: string, names: ListedName[]): string[] {
    return names.filter(({ name, kind, offset }) => kind === definitionKind && /^\s*==/.test(text.slice(offset + name.length)))
        .map(({ name }) => name);
}

function linesOf(text: string): string[] {
    return text.split('\n').filter(line => line);
}

/** The card with a behaviour that the model allows, when there is one. */
function exampleIn({ exampleFile }: ProgramEnd): TraceCheckResult[] {
    return exampleFile ? [{ formula: 'What the model can do', outcome: 'example', text: 'Click to walk through the steps.', states: '', traceFile: exampleFile }] : [];
}

/** The text that the model prints, as a part of the results. */
function printedText(text: string): Pick<TraceCheckResults, 'printed'> {
    return text.trim() ? { printed: text.trimEnd() } : {};
}

/**
 * The result for each formula, and an example. The counterexample is with the formula that it makes false. The verdict
 * is the last line of the output, after the text that the model prints.
 */
export function tlaResultsOf(end: ProgramEnd): TraceCheckResults {
    if (end.exitCode !== 0 && end.exitCode !== 2)
        return { results: [resultOf(end)], notes: [], ...printedText(end.output) };
    const output = end.output.trimEnd(), verdictStart = output.lastIndexOf('\n') + 1;
    const { formulas, introduction, states, summary }: TlaVerdict = JSON.parse(output.slice(verdictStart)), warnings = warningsIn(end.errors);
    return {
        ...printedText(output.slice(0, verdictStart)),
        results: [...formulas.map(({ name, outcome, text }) => ({
            formula: name, outcome: outcomes[outcome], text: text.trimEnd(),
            ...(outcome === 'counterexample' || outcome === 'error' ? { states: states.trimEnd(), traceFile: end.traceFile } : { states: '' })
        })), ...exampleIn(end)],
        notes: [...linesOf(introduction), ...linesOf(summary), ...(warnings ? [`Warning: ${warnings}`] : [])]
    };
}
