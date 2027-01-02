// The column of the results: a card for each command of a run, the last run
// first. The extension sends all runs after each change, as
// src/runs/runHistory.ts describes them. A click on a card shows its instance.
import type { CommandResult, Run } from "../src/runs/runHistory";
import type { Extension } from "./Extension";
import { element } from "./Elements";
import { RunCard, instanceLinkOf } from "./RunCard";
import { type CopiedInstanceOfRun, textOfRun } from "./RunText";

/** Sends a message to the extension. */
type Post = Extension["post"];

/** A node of the page, with the text of the command that it shows. */
interface ShownNode {
    text?: string;
    node: HTMLElement;
}

// The link of the instance below or above the shown one, in the order of the cards.
export function neighbourLink(runs: Run[], shownLink: string | undefined, distance: number): string | undefined {
    const links = runs.flatMap(run => run.commands).map(instanceLinkOf).filter(link => link !== undefined);
    const place = shownLink === undefined ? -1 : links.indexOf(shownLink);
    return place < 0 ? links[0] : links[place + distance];
}

// Puts the nodes in the parent without taking out the ones that stay.
function setChildren(parent: HTMLElement, nodes: HTMLElement[]): void {
    const staying = new Set<Node>(nodes);
    for (const child of [...parent.childNodes])
        if (!staying.has(child))
            child.remove();
    nodes.forEach((node, place) => {
        if (parent.childNodes[place] !== node)
            parent.insertBefore(node, parent.childNodes[place] ?? null);
    });
}

export class RunResults {
    private readonly cardActions = {
        open: (link: string) => this.open(link),
        openInModel: (link: string) => this.post("openResult", { link })
    };
    private runs: Run[] = [];
    private shownLink: string | undefined;
    private copiedRun: number | undefined;
    // The cards whose details the user opened, by run and place.
    private readonly opened = new Set<string>();
    // The cards and sections of the page. An unchanged card stays, so that it keeps the focus and gets clicks.
    private nodes = new Map<string, ShownNode>();

    constructor(private readonly column: HTMLElement, private readonly post: Post) {}

    show({ runs, shownLink }: { runs: Run[], shownLink?: string }): void {
        const isNewRun = runs[0]?.number !== this.runs[0]?.number;
        this.runs = runs;
        const previousNodes = this.nodes;
        this.nodes = new Map();
        const sections: HTMLElement[] = runs.map(run => this.section(run, previousNodes));
        if (runs.length === 0)
            sections.push(element("p", "hint", "Run a command of an Alloy model, or check a TLA+ model, to see its result here."));
        else if (runs.some(run => !run.running))
            sections.push(this.button("Clear results", "clear", () => this.post("clearResults", {})));
        setChildren(this.column, sections);
        if (isNewRun)
            this.column.scrollTop = 0;
        this.mark(shownLink);
    }

    openNeighbour(distance: number): void {
        const link = neighbourLink(this.runs, this.shownLink, distance);
        if (link)
            this.open(link);
    }

    /** The command of the shown instance. */
    get shownCommand(): CommandResult | undefined {
        return this.runs.flatMap(run => run.commands).find(command => this.shownLink !== undefined && instanceLinkOf(command) === this.shownLink);
    }

    /** The title of the command of the shown instance, its result and the details of the solver. */
    textOfShownCommand(): string[] {
        const command = this.shownCommand;
        if (!command)
            return ["Alloy instance"];
        const { title, fullTitle, result, details } = command;
        return [fullTitle || title, ...[result.map(part => part.text).join("").trim(), ...details].filter(text => text)];
    }

    /** Makes the text of a run from the instances that the extension read. */
    copyRun({ number, instances }: { number: number, instances: CopiedInstanceOfRun[] }): void {
        const run = this.runs.find(candidate => candidate.number === number);
        if (!run)
            return;
        this.post("copyRunText", { text: textOfRun(run, instances) });
        this.noteCopiedRun(number);
        setTimeout(() => this.noteCopiedRun(undefined), 1500);
    }

    private noteCopiedRun(number: number | undefined): void {
        this.copiedRun = number;
        this.show({ runs: this.runs, shownLink: this.shownLink });
    }

    private open(link: string): void {
        this.mark(link);
        this.post("openResult", { link });
    }

    private mark(link: string | undefined): void {
        const isOther = link !== this.shownLink, hasFocus = document.activeElement?.classList.contains("result");
        this.shownLink = link;
        const cards = [...this.column.querySelectorAll<HTMLElement>(".result")];
        const shown = cards.filter(card => link !== undefined && card.dataset.link === link);
        for (const card of cards) {
            card.classList.toggle("shown", shown.includes(card));
            card.toggleAttribute("aria-current", shown.includes(card));
        }
        for (const card of isOther ? shown : []) {
            card.scrollIntoView({ block: "nearest" });
            if (hasFocus)
                card.focus({ preventScroll: true });
        }
    }

    private button(text: string, className: string, onClick: () => void): HTMLButtonElement {
        const node = element("button", className, text);
        node.addEventListener("click", onClick);
        return node;
    }

    private section(run: Run, previousNodes: Map<string, ShownNode>): HTMLElement {
        const key = "run " + run.number, node = previousNodes.get(key)?.node ?? element("section", "");
        const cards = run.commands.map((command, place) => this.cardOf(command, run.number + "." + place, previousNodes));
        this.nodes.set(key, { node });
        setChildren(node, [this.head(run), ...cards, ...(run.printed ? [element("pre", "printed", run.printed)] : []), ...run.notes.map(note => this.note(note))]);
        return node;
    }

    private head({ number, title, commands: { length: count }, running }: Run): HTMLElement {
        const about = title ?? (count > 1 ? count + " commands" : "");
        return element("div", "head", element("h1", "", "Run " + number + (about ? ": " + about : "")), 
            running ? this.button("Stop", "stop", () => this.post("stopRun", {})) : this.copyButton(number));
    }

    private copyButton(number: number): HTMLButtonElement {
        const isCopied = number === this.copiedRun, button = element("button", "copy", isCopied ? "Copied" : "Copy run");
        button.title = "Copy all commands of this run with the steps of their instances, as text";
        button.addEventListener("click", () => this.post("copyRun", { number }));
        return button;
    }

    private cardOf(command: CommandResult, key: string, previousNodes: Map<string, ShownNode>): HTMLElement {
        const text = JSON.stringify(command), previous = previousNodes.get(key);
        const node = previous?.text === text ? previous.node : new RunCard(command, key, this.opened, this.cardActions).node;
        this.nodes.set(key, { text, node });
        return node;
    }

    private note(note: string): HTMLElement {
        return /errors|warnings/.test(note) ? this.button(note, "problems", () => this.post("showProblems", {})) : element("p", "", note);
    }
}
