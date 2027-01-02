// What a user does with the jar of Java Alloy: run its language server, and open a model in its editor.
// The setting vet.javaAlloyJar and vet.useJavaLanguageServer are written by test/editor/start.js before
// the window starts, because the extension reads them once, when it activates.
const assert = require("assert");
const { execSync } = require("child_process");
const vscode = require("vscode");
const { until, step, openModel, runOf } = require("./extensionWindow");

/** The running processes whose command line matches the pattern, as [pid, command]. */
function processes(pattern) {
    const text = execSync(`pgrep -fl ${JSON.stringify(pattern)} || true`).toString().trim();
    return text ? text.split("\n").map(line => {
        const space = line.indexOf(" ");
        return [Number(line.slice(0, space)), line.slice(space + 1)];
    }) : [];
}

async function scenario({ history, visualizer, command, outcomes, finished }) {
    const jar = vscode.workspace.getConfiguration("vet").get("javaAlloyJar");
    const commandsOf = (pattern, except = []) => processes(pattern).filter(([pid]) => !except.includes(pid));
    await step("the language server of the jar is the one that runs", async () => {
        await until(() => commandsOf(`${jar} ls`).length > 0, "the language server of the jar");
    });
    await step("run all commands of a model in the language server of the jar", async () => {
        const file = await openModel("lights.als");
        const lenses = await until(async () => {
            const found = await vscode.commands.executeCommand("vscode.executeCodeLensProvider", file);
            return found.length === 3 && found;
        }, "lenses");
        assert.deepStrictEqual(lenses.map(({ command }) => command.title), ["$(play) Run", "$(play) Check", "$(play) Check"]);
        await command("runAllCommands");
        await finished(1);
        assert.deepStrictEqual(outcomes(), ["instance", "counterexample", "noCounterexample"]);
        assert.deepStrictEqual(history.runs[0].commands.map(({ title }) => title),
            ["Run switchTwice for 3", "Check neverGreen for 3", "Check colour for 3"]);
        assert.match(history.runs[0].commands[0].result[0].text, /Instance found\. Predicate is consistent\./);
        assert.ok(history.latestInstance?.startsWith("XML: "), "the run finds an instance");
    });
    await step("the instance opens in Java Alloy, and not in the page of the extension", async () => {
        await command("openLatestInstance");
        await new Promise(resolve => setTimeout(resolve, 3000));
        assert.strictEqual(visualizer.hasInstance, false, "the page of the extension shows no instance");
        assert.deepStrictEqual(visualizer.viewMessages.filter(({ method }) => method === "showViz"), []);
    });
    await step("open the model in Java Alloy", async () => {
        const file = await openModel("lights.als");
        const before = processes(`${jar} gui`).map(([pid]) => pid);
        await command("openModelInJavaAlloy");
        const started = await until(() => commandsOf(`${jar} gui`, before), "the window of Java Alloy");
        assert.ok(started.some(([, line]) => line.endsWith(file.fsPath)), JSON.stringify(started));
        // The extension leaves the window of Java Alloy open, so the test closes the one that it started.
        for (const [pid] of started)
            process.kill(pid, "SIGTERM");
    });
}

exports.run = runOf(scenario);
