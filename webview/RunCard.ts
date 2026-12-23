import type { CommandResult, Outcome } from "../src/runs/runHistory";
import { element, targetOf } from "./Elements";

/** What the user does with a card. */
export interface CardActions {
    /** Shows the instance of a card. */
    open(link: string): void;
    openInModel(link: string): void;
}

const instanceLinkStart = "XML: ";

export const outcomeNames: Record<Outcome, string> = {
    running: "Running", instance: "Instance found", counterexample: "Counterexample found",
    noInstance: "No instance", noCounterexample: "No counterexample", done: "Done", stopped: "Not finished",
    holds: "No counterexample", doesNotHold: "Counterexample found", noVerdict: "No verdict"
};

export function instanceLinkOf(command: CommandResult): string | undefined {
    return command.result.map(part => part.link).find(link => link?.startsWith(instanceLinkStart));
}

/** The card of a command. A click on a card with an instance shows the instance. */
export class RunCard {
    readonly node: HTMLElement;

    /** The opened cards are the ones of which the user opened the details, by their keys. */
    constructor(private readonly command: CommandResult, private readonly key: string, private readonly opened: Set<string>,
                private readonly actions: CardActions) {
        this.node = element("article", "result " + command.outcome, this.header(), ...this.texts(), ...this.modelButtons(), ...this.details());
        const link = instanceLinkOf(command);
        if (link)
            this.makeClickable(link);
    }

    private header(): HTMLElement {
        const { outcome, title, fullTitle } = this.command, heading = element("h2", "", title);
        if (fullTitle)
            heading.title = fullTitle;
        return element("header", "", element("span", "badge", outcomeNames[outcome]), heading);
    }

    private texts(): HTMLElement[] {
        const { unexpected, activity, result, states } = this.command, message = activity || result.map(part => part.text).join("").trim();
        return [
            ...(unexpected ? [element("p", "unexpected", "This is not what the command expects.")] : []),
            ...(message ? [element("p", "message", message)] : []),
            ...(states ? [element("pre", "trace", states)] : [])
        ];
    }

    // The buttons for the links that are not to an instance.
    private modelButtons(): HTMLElement[] {
        return this.command.result.flatMap(({ link, text }) => {
            if (!link || link.startsWith(instanceLinkStart))
                return [];
            const button = element("button", "", "Mark the " + text.trim() + " in the model");
            button.addEventListener("click", () => this.actions.openInModel(link));
            return [button];
        });
    }

    private details(): HTMLElement[] {
        const { opened, key, command: { details } } = this;
        if (details.length === 0)
            return [];
        const node = element("details", "", element("summary", "", "Solver details"), element("pre", "", details.join("\n")));
        node.open = opened.has(key);
        node.addEventListener("toggle", () => node.open ? opened.add(key) : opened.delete(key));
        return [node];
    }

    private makeClickable(link: string): void {
        const { node } = this;
        node.dataset.link = link;
        node.tabIndex = 0;
        node.addEventListener("click", ev => {
            if (!targetOf(ev).closest("button, details"))
                this.actions.open(link);
        });
        node.addEventListener("keydown", ev => {
            if (ev.target === node && ev.key === "Enter")
                this.actions.open(link);
        });
    }
}
