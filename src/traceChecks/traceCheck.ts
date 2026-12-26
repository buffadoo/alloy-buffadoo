/** A check of all traces of a model, as the alloy program takes it. */
export interface TraceCheck {
    title: string;
    parameters: string[];
    /** What the program does during the check, for the card. */
    activity?: string;
    /** Whether the program can write a counterexample as a trace for the visualizer. */
    writesTrace?: boolean;
    /** Whether the program can write an example when there is no counterexample. */
    writesExample?: boolean;
    /** Whether each formula gets a card of its own, instead of one card with the title. */
    hasCardPerFormula?: boolean;
}

export interface Refinement {
    concrete: string;
    abstract: string;
    hidden: string[];
    /** Whether a step that changes no visible variable counts too. In TLA+ it does not. */
    comparesEachState: boolean;
    scope: string;
}

export interface Reachability {
    predicate: string;
    /** The predicate that the traces satisfy, or an empty text for all traces of the model. */
    within: string;
    scope: string;
}

export interface Closure {
    fairness: string;
    /** The predicate that the traces satisfy, or an empty text for all traces of the model. */
    within: string;
    scope: string;
}

function option(name: string, value: string): string[] {
    return value ? [name, value] : [];
}

function withinText(within: string): string {
    return within ? ` within ${within}` : '';
}

function scopeText(scope: string): string {
    return scope ? ` for ${scope}` : '';
}

export function checkOfRefinement({ concrete, abstract, hidden, comparesEachState, scope }: Refinement): TraceCheck {
    const hiding = hidden.length > 0 ? ` hiding ${hidden.join(', ')}` : '';
    const comparison = comparesEachState ? ' state by state' : '';
    return {
        title: `${concrete} refines ${abstract}${hiding}${comparison}${scopeText(scope)}`,
        parameters: ['refine', '-c', concrete, '-a', abstract, ...option('-h', hidden.join(',')),
            ...(comparesEachState ? [] : ['-r']), ...option('-s', scope)],
        writesTrace: true
    };
}

export function checkOfReachability({ predicate, within, scope }: Reachability): TraceCheck {
    return {
        title: `${predicate} stays reachable${withinText(within)}${scopeText(scope)}`,
        parameters: ['reach', '-p', predicate, ...option('-w', within), ...option('-s', scope)]
    };
}

export function checkOfClosure({ fairness, within, scope }: Closure): TraceCheck {
    return {
        title: `${fairness} is machine-closed${withinText(within)}${scopeText(scope)}`,
        parameters: ['closure', '-f', fairness, ...option('-w', within), ...option('-s', scope)]
    };
}
