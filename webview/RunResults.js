// The column of the results: a card for each command of a run, the last run
// first. The extension sends all runs after each change, as
// src/runs/runHistory.ts describes them. A click on a card shows its instance.
const instanceLinkStart = "XML: ";

function instanceLinkOf(command) {
    return command.result.map(part => part.link).find(link => link && link.startsWith(instanceLinkStart));
}

// The link of the instance below or above the shown one, in the order of the cards.
function neighbourLink(runs, shownLink, distance) {
    const links = runs.flatMap(run => run.commands).map(instanceLinkOf).filter(link => link);
    const place = links.indexOf(shownLink);
    return place < 0 ? links[0] : links[place + distance];
}

class RunResults {
    static outcomeNames = {
        running: "Running", instance: "Instance found", counterexample: "Counterexample found",
        noInstance: "No instance", noCounterexample: "No counterexample", done: "Done", stopped: "Not finished",
        holds: "Holds", doesNotHold: "Does not hold", noVerdict: "No verdict"
    };

    constructor(column, post) {
        this.column = column;
        this.post = post;
        this.runs = [];
        this.shownLink = undefined;
        // The cards whose details the user opened, by run and place.
        this.opened = new Set();
        // The cards and sections of the page. An unchanged card stays, so that it keeps the focus and gets clicks.
        this.nodes = new Map();
    }

    show({ runs, shownLink }) {
        const isNewRun = runs[0]?.number !== this.runs[0]?.number;
        this.runs = runs;
        const previousNodes = this.nodes;
        this.nodes = new Map();
        const sections = runs.map(run => this.section(run, previousNodes));
        if (runs.length === 0)
            sections.push(this.element("p", "hint", "Run a command of an Alloy model to see its result here."));
        else if (runs.some(run => !run.running))
            sections.push(this.button("Clear results", "clear", "clearResults"));
        this.setChildren(this.column, sections);
        if (isNewRun)
            this.column.scrollTop = 0;
        this.mark(shownLink);
    }

    openNeighbour(distance) {
        const link = neighbourLink(this.runs, this.shownLink, distance);
        if (link)
            this.open(link);
    }

    open(link) {
        this.mark(link);
        this.post("openResult", { link });
    }

    mark(link) {
        const isOther = link !== this.shownLink, hasFocus = document.activeElement?.classList.contains("result");
        this.shownLink = link;
        for (const card of this.column.querySelectorAll(".result")) {
            const isShown = link !== undefined && card.dataset.link === link;
            card.classList.toggle("shown", isShown);
            card.toggleAttribute("aria-current", isShown);
            if (isShown && isOther) {
                card.scrollIntoView({ block: "nearest" });
                if (hasFocus)
                    card.focus({ preventScroll: true });
            }
        }
    }

    // Puts the nodes in the parent without taking out the ones that stay.
    setChildren(parent, nodes) {
        const staying = new Set(nodes);
        for (const child of [...parent.childNodes])
            if (!staying.has(child))
                child.remove();
        nodes.forEach((node, place) => {
            if (parent.childNodes[place] !== node)
                parent.insertBefore(node, parent.childNodes[place] ?? null);
        });
    }

    element(tag, className, ...children) {
        const node = document.createElement(tag);
        node.className = className;
        node.append(...children);
        return node;
    }

    button(text, className, method, data = {}) {
        const node = this.element("button", className, text);
        node.addEventListener("click", () => this.post(method, data));
        return node;
    }

    section(run, previousNodes) {
        const count = run.commands.length;
        const head = this.element("div", "head", this.element("h1", "",
            "Run " + run.number + (count > 1 ? ": " + count + " commands" : "")));
        if (run.running)
            head.append(this.button("Stop", "stop", "stopRun"));
        const cards = run.commands.map((command, place) => {
            const key = run.number + "." + place, text = JSON.stringify(command), previous = previousNodes.get(key);
            const node = previous?.text === text ? previous.node : this.card(command, key);
            this.nodes.set(key, { text, node });
            return node;
        });
        const notes = run.notes.map(note => /errors|warnings/.test(note) ? this.button(note, "problems", "showProblems")
            : this.element("p", "", note));
        const key = "run " + run.number, node = previousNodes.get(key)?.node ?? this.element("section", "");
        this.nodes.set(key, { node });
        this.setChildren(node, [head, ...cards, ...notes]);
        return node;
    }

    card(command, key) {
        const text = command.result.map(part => part.text).join("").trim();
        const node = this.element("article", "result " + command.outcome, this.element("header", "",
            this.element("span", "badge", RunResults.outcomeNames[command.outcome]), this.element("h2", "", command.title)));
        if (command.fullTitle)
            node.querySelector("h2").title = command.fullTitle;
        if (command.unexpected)
            node.append(this.element("p", "unexpected", "This is not what the command expects."));
        if (command.activity || text)
            node.append(this.element("p", "message", command.activity || text));
        if (command.states)
            node.append(this.element("pre", "trace", command.states));
        for (const { link, text: linkedText } of command.result)
            if (link && !link.startsWith(instanceLinkStart))
                node.append(this.button("Mark the " + linkedText.trim() + " in the model", "", "openResult", { link }));
        if (command.details.length > 0)
            node.append(this.details(command, key));
        const link = instanceLinkOf(command);
        if (link)
            this.makeClickable(node, link);
        return node;
    }

    makeClickable(node, link) {
        node.dataset.link = link;
        node.tabIndex = 0;
        node.addEventListener("click", ev => {
            if (!ev.target.closest("button, details"))
                this.open(link);
        });
        node.addEventListener("keydown", ev => {
            if (ev.target === node && ev.key === "Enter")
                this.open(link);
        });
    }

    details(command, key) {
        const node = this.element("details", "", this.element("summary", "", "Solver details"),
            this.element("pre", "", command.details.join("\n")));
        node.open = this.opened.has(key);
        node.addEventListener("toggle", () => node.open ? this.opened.add(key) : this.opened.delete(key));
        return node;
    }
}

if (typeof module === "object")
    module.exports = { neighbourLink };
