import { ListedName } from '../traceChecks/modelNames';
import { TraceCheck } from '../traceChecks/traceCheck';
import { ProgramEnd, TraceCheckResult, resultOf } from '../traceChecks/traceCheckResult';

/** A TLA+ module and the configuration file that says what to check. */
export interface TlaModel {
    module: string;
    configurationFile: string;
}

const definitionKind = 12;
const endOfSearch = /^(The search stopped|\d+ random traces|\d+ different states)/;

function withConfiguration(command: string[], { configurationFile }: TlaModel): string[] {
    return [...command, '-c', configurationFile];
}

export function checkOfModel(model: TlaModel): TraceCheck {
    return { title: `Check ${model.module}`, activity: 'Exploring all states...', parameters: withConfiguration(['exec'], model) };
}

export function checkOfRandomTraces(model: TlaModel): TraceCheck {
    return { title: `Simulate ${model.module}`, activity: 'Making random traces...', parameters: withConfiguration(['simulate'], model) };
}

export function checkOfTlaReachability(model: TlaModel, predicate: string): TraceCheck {
    return { title: `${predicate} stays reachable`, activity: 'Exploring all states...', parameters: withConfiguration(['reach', '-p', predicate], model) };
}

export function checkOfTlaClosure(model: TlaModel): TraceCheck {
    return { title: `The fairness of ${model.module} is machine-closed`, activity: 'Exploring all states...', parameters: withConfiguration(['closure'], model) };
}

/** The definitions without parameters, which can be a predicate. */
export function definitionsWithoutParameters(text: string, names: ListedName[]): string[] {
    return names.filter(({ name, kind, offset }) => kind === definitionKind && /^\s*==/.test(text.slice(offset + name.length)))
        .map(({ name }) => name);
}

/** The program writes the number of states after the states of the counterexample, or alone when there is none. */
export function tlaResultOf(end: ProgramEnd): TraceCheckResult {
    const result = resultOf(end), output = end.output.trimEnd();
    if (result.outcome === 'noCounterexample')
        return { ...result, text: endOfSearch.test(output) ? `Alloy finds no counterexample.\n${output}` : output };
    if (result.outcome !== 'counterexample')
        return result;
    const lines = result.states.split('\n');
    const notes = lines.filter(line => endOfSearch.test(line));
    return { ...result, text: [result.text, ...notes].join('\n'), states: lines.filter(line => !endOfSearch.test(line)).join('\n') };
}
