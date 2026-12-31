// The extension in the window of a test, and what the tests do with it.
const assert = require("assert"), fs = require("fs"), path = require("path");
const vscode = require("vscode");

async function until(condition, what) {
    for (let i = 0; i < 80; i++) {
        const value = await condition();
        if (value) return value;
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error("Timeout: " + what);
}

const start = Date.now();
const report = line => fs.appendFileSync(process.env.ALLOY_TEST_REPORT, `${line} (${Date.now() - start} ms)\n`);
const step = async (name, action) => { await action(); report("ok: " + name); };
const pathOf = name => path.join(process.env.ALLOY_TEST_MODELS, name);

async function openModel(name) {
    const file = vscode.Uri.file(pathOf(name));
    await vscode.window.showTextDocument(file, vscode.ViewColumn.One);
    await until(() => vscode.window.activeTextEditor?.document.fileName === file.fsPath, "editor of " + name);
    return file;
}

/** The actions on the extension, which starts when it is not active yet. */
async function extensionActions() {
    const { history, visualizer } = await vscode.extensions.getExtension("Buffadoo.vet").activate();
    const command = (name, ...parameters) => vscode.commands.executeCommand("vet." + name, ...parameters);
    const outcomes = () => history.runs[0].commands.map(({ outcome }) => outcome);
    const finished = number => until(() => history.runs[0]?.number === number && !history.isRunning, "run " + number);
    const latestNumber = () => history.runs[0]?.number ?? 0;
    // Takes the choice at the given place in each list, and the default scope in the last box. In the
    // list of the variables to hide it marks the variable at the given place, and then takes the choice
    // at the place compared.
    const choose = async (name, places, hidden, compared) => {
        let failure;
        command(name).then(undefined, error => failure = error);
        for (const place of hidden === undefined ? [...places, 0] : [...places, hidden, compared, 0]) {
            await new Promise(resolve => setTimeout(resolve, 700));
            for (let i = 0; i < place; i++)
                await vscode.commands.executeCommand("workbench.action.quickOpenSelectNext");
            if (hidden !== undefined && place === hidden)
                await vscode.commands.executeCommand("workbench.action.quickPickManyToggle");
            await vscode.commands.executeCommand("workbench.action.acceptSelectedQuickOpenItem");
            if (failure) throw failure;
        }
    };
    const checked = async (number, title, outcome) => {
        await finished(number);
        const [card] = history.runs[0].commands;
        assert.deepStrictEqual([card.title, card.outcome], [title, outcome], JSON.stringify(card));
        return card;
    };
    return { history, visualizer, command, outcomes, finished, latestNumber, choose, checked };
}

/** What VS Code calls for a test: runs the scenario within a minute and reports how it ended. */
const runOf = scenario => async () => {
    const limit = new Promise((_, reject) => setTimeout(() => reject(new Error("The scenario takes too long.")),
        60000 + Number(process.env.ALLOY_TEST_WAIT || 0)));
    try {
        await Promise.race([scenario(await extensionActions()), limit]);
        report("passed");
    } catch (error) {
        report("failed: " + error.stack);
        throw error;
    }
};

module.exports = { until, step, pathOf, openModel, runOf };
