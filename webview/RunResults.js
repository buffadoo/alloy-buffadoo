// The page of the results: a card for each command of a run, the last run
// first. The extension sends all runs after each change ({ runs }), as
// src/runs/runHistory.ts describes them.
(function () {
    const vscode = acquireVsCodeApi();
    const page = document.getElementById("runs");
    const names = {
        running: "Running", instance: "Instance found", counterexample: "Counterexample found",
        noInstance: "No instance", noCounterexample: "No counterexample", done: "Done", stopped: "Not finished",
        holds: "Holds", doesNotHold: "Does not hold", noVerdict: "No verdict"
    };
    // The cards whose details the user opened, by run and place.
    const opened = new Set();

    function element(tag, className, ...children) {
        const node = document.createElement(tag);
        node.className = className;
        node.append(...children);
        return node;
    }

    function button(text, className, message) {
        const node = element("button", className, text);
        node.addEventListener("click", () => vscode.postMessage(message));
        return node;
    }

    function linkText(link, text) {
        if (!link.startsWith("XML: "))
            return "Mark the " + text.trim() + " in the model";
        return /Counterexample/.test(text) ? "Show counterexample" : "Show instance";
    }

    function details(command, key) {
        const node = element("details", "details", element("summary", "", "Solver details"),
            element("pre", "", command.details.join("\n")));
        node.open = opened.has(key);
        node.addEventListener("toggle", () => node.open ? opened.add(key) : opened.delete(key));
        return node;
    }

    function card(command, key) {
        const text = command.result.map(part => part.text).join("").trim();
        const node = element("article", "card " + command.outcome,
            element("header", "", element("span", "badge", names[command.outcome]), element("h2", "", command.title)));
        if (command.fullTitle)
            node.querySelector("h2").title = command.fullTitle;
        if (command.unexpected)
            node.append(element("p", "unexpected", "This is not what the command expects."));
        if (command.activity || text)
            node.append(element("p", "text", command.activity || text));
        if (command.states)
            node.append(element("pre", "states", command.states));
        for (const { link, text: linkedText } of command.result)
            if (link)
                node.append(button(command.title === "Metamodel" ? "Show metamodel" : linkText(link, linkedText),
                    "open", { action: "open", link }));
        if (command.details.length > 0)
            node.append(details(command, key));
        return node;
    }

    function section(run) {
        const count = run.commands.length;
        const head = element("div", "head", element("h1", "",
            "Run " + run.number + (count > 1 ? ": " + count + " commands" : "")));
        if (run.running)
            head.append(button("Stop", "stop", { action: "stop" }));
        const node = element("section", run.running ? "run now" : "run", head,
            ...run.commands.map((command, place) => card(command, run.number + "." + place)));
        for (const note of run.notes)
            node.append(/errors|warnings/.test(note) ? button(note, "note problems", { action: "showProblems" })
                : element("p", "note", note));
        return node;
    }

    window.addEventListener("message", ({ data: { runs } }) => {
        if (runs.length === 0) {
            page.replaceChildren(element("p", "empty", "Run a command of an Alloy model to see its result here."));
            return;
        }
        const top = document.scrollingElement.scrollTop;
        page.replaceChildren(...runs.map(section));
        if (runs.some(run => !run.running))
            page.append(button("Clear results", "clear", { action: "clear" }));
        document.scrollingElement.scrollTop = top;
    });
    vscode.postMessage({ action: "ready" });
})();
