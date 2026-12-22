/** The command to run, as the server's ExecuteAlloyCommand takes it: model, index, line and column. */
export type RunTarget = [uri: string, index: number, line: number, character: number];

export function allCommandsOf(uri: string): RunTarget {
    return [uri, -1, 0, 0];
}
