import type { Run } from "../src/runs/runHistory";
import { statesOfFile } from "./InstanceStates";
import { statesText } from "./InstanceText";
import { instanceLinkOf, outcomeNames } from "./RunCard";
import type { Trace } from "./View";

/** An instance of a run, as the extension reads it: its file, which has all states, and its trace with the names of the steps. */
export interface CopiedInstanceOfRun {
    link: string;
    xml: string;
    variables: Trace | null;
}

/** A run as text: each command with its result and all states of its instance. */
export function textOfRun(run: Run, instances: CopiedInstanceOfRun[]): string {
    const states = new Map(instances.map(({ link, xml, variables }) => [link, statesText(statesOfFile(xml), variables)]));
    const commands = run.commands.map(command => {
        const { fullTitle, title, outcome, result, states: visibleStates } = command, link = instanceLinkOf(command);
        return ["## " + (fullTitle || title), outcomeNames[outcome] + ". " + result.map(part => part.text).join("").trim(),
            (link && states.get(link)) || visibleStates || ""].filter(part => part).join("\n\n");
    });
    return ["# Run " + run.number + (run.title ? ": " + run.title : ""), ...commands, ...(run.printed ? [run.printed] : []), ...run.notes].join("\n\n") + "\n";
}
