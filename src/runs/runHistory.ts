import { ForbiddenStep, TraceCheckOutcome, TraceCheckResult } from '../traceChecks/traceCheckResult';
import { CommandTitle, CommandTitles } from './commandTitles';
import { OutputKind, OutputMessage } from './outputMessage';

export type Outcome = 'running' | 'instance' | 'counterexample' | 'noInstance' | 'noCounterexample' | 'done' | TraceCheckOutcome;

export interface ResultPart {
    text: string;
    link?: string;
}

/** What is known about one command of a run. */
export interface CommandResult extends CommandTitle {
    outcome: Outcome;
    unexpected: boolean;
    activity: string;
    result: ResultPart[];
    details: string[];
    /** The states of the counterexample of a trace check. */
    states?: string;
    /** The step of the counterexample of a refinement check that the coarse model does not allow. */
    forbiddenStep?: ForbiddenStep;
}

export interface Run {
    number: number;
    running: boolean;
    commands: CommandResult[];
    notes: string[];
}

const activities = /^(Generating CNF|Solving|Writing the XML file|Starting the solver)\.\.\.$/;
const outcomes: [RegExp, Outcome][] = [
    [/No counterexample found/, 'noCounterexample'],
    [/Counterexample found/, 'counterexample'],
    [/No instance found/, 'noInstance'],
    [/Instance found/, 'instance']
];

function setResult(command: CommandResult, { message, link }: OutputMessage): void {
    command.activity = '';
    const outcome = outcomes.find(([pattern]) => pattern.test(message));
    if (outcome) {
        command.outcome = outcome[1];
        command.unexpected = message.includes('contrary to expectation');
    } else if (command.outcome === 'running') {
        command.outcome = 'done';
    }
    command.result.push({ text: message.replace(/\s+/g, ' '), link });
}

/** The runs of this session, made from the messages that the server sends while it runs commands. */
export class RunHistory {
    static readonly instanceLinkStart = 'XML: ';
    private static readonly maximumLength = 20;
    readonly runs: Run[] = [];
    latestInstance: string | undefined;
    /** The titles of the commands of the model that runs. */
    titles = new CommandTitles();
    private inSummary = false;
    private count = 0;

    get isRunning(): boolean {
        return this.runs[0]?.running ?? false;
    }

    get instanceLinks(): string[] {
        return this.runs.flatMap(run => RunHistory.instanceLinksOf(run));
    }

    static instanceLinksOf(run: Run): string[] {
        return run.commands.flatMap(command => command.result)
            .flatMap(({ link }) => link?.startsWith(RunHistory.instanceLinkStart) ? [link] : []);
    }

    add(output: OutputMessage): void {
        const run = this.isRunning ? this.runs[0] : this.startRun();
        if (output.link?.startsWith(RunHistory.instanceLinkStart))
            this.latestInstance = output.link;
        switch (output.messageType) {
            case OutputKind.runCompleted: this.complete(run, output.message.trim()); break;
            case OutputKind.warning: run.notes.push(output.message.trim()); break;
            case OutputKind.result: this.addResult(run, output); break;
            default: this.addProgress(run, output);
        }
    }

    startTraceCheck(title: string): void {
        this.startCommand(this.startRun(), { title }).activity = 'Checking with mCRL2...';
    }

    completeTraceCheck({ outcome, text, states, traceFile, forbiddenStep }: TraceCheckResult): void {
        const [run] = this.runs, link = traceFile && RunHistory.instanceLinkStart + traceFile;
        this.latestInstance = link || this.latestInstance;
        Object.assign(run.commands[0], { outcome, states, forbiddenStep, result: [{ text, link }] });
        this.complete(run, '');
    }

    /** Ends the current run when the server stops before it says so. */
    abandonRun(reason: string): void {
        if (this.isRunning)
            this.complete(this.runs[0], reason);
    }

    clear(): void {
        this.runs.splice(this.isRunning ? 1 : 0);
    }

    private startRun(): Run {
        const run: Run = { number: ++this.count, running: true, commands: [], notes: [] };
        this.runs.unshift(run);
        this.runs.splice(RunHistory.maximumLength);
        this.inSummary = false;
        return run;
    }

    private startCommand(run: Run, title: CommandTitle): CommandResult {
        const command: CommandResult =
            { ...title, outcome: 'running', unexpected: false, activity: '', result: [], details: [] };
        run.commands.push(command);
        return command;
    }

    private complete(run: Run, message: string): void {
        run.running = false;
        for (const command of run.commands) {
            command.activity = '';
            if (command.outcome === 'running')
                command.outcome = 'stopped';
        }
        if (message)
            run.notes.push(message === 'failure' ? 'The run failed.' : message);
    }

    private addProgress(run: Run, output: OutputMessage): void {
        const title = /^Executing "(.*)"$/s.exec(output.message.trim());
        if (title) {
            this.startCommand(run, this.titles.titleOf(title[1]));
            return;
        }
        // The cards of the commands already show what the summary repeats.
        this.inSummary ||= /^\d+ commands were executed/.test(output.message);
        const command = run.commands.at(-1);
        if (this.inSummary || !command)
            return;
        if (output.replaceLast)
            command.details.pop();
        for (const line of output.message.split('\n').map(text => text.trim()).filter(text => text)) {
            if (activities.test(line))
                command.activity = line;
            else
                command.details.push(line);
        }
    }

    private addResult(run: Run, output: OutputMessage): void {
        if (this.inSummary) {
            if (!output.link)
                run.notes.push(output.message.trim());
            return;
        }
        const isOfCommand = run.commands.length > 0 && !/^There (were|are) /.test(output.message);
        if (output.link || isOfCommand)
            setResult(run.commands.at(-1) ?? this.startCommand(run, { title: 'Metamodel' }), output);
        else
            run.notes.push(output.message.trim());
    }
}
