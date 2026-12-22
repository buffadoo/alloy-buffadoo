/** The kinds of messages of a run, by the numbers that the server sends. */
export enum OutputKind { runStarted, progress, result, runCompleted, warning }

/** The parameter of the server's alloy/showExecutionOutput. */
export interface OutputMessage {
    messageType: OutputKind;
    message: string;
    link?: string;
    bold: boolean;
    replaceLast: boolean;
    lineBreak: boolean;
}
