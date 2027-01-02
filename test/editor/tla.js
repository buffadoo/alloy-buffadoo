// What a user does with a TLA+ module, with the program of the extension.
const assert = require("assert"), fs = require("fs"), path = require("path");
const vscode = require("vscode");
const { until, step, pathOf, openModel, runOf } = require("./extensionWindow");

async function scenario({ history, visualizer, command, outcomes, finished, latestNumber, choose, checked }) {
    // The trace of the reachability counterexample, which the .view test uses later.
    let traceLink;
    await step("read and write files in the folder of a TLA+ module", async () => {
        fs.writeFileSync(pathOf("Books.tla"), '---- MODULE Books ----\nEXTENDS Json, CSV, IOUtils\nASSUME CSVWrite("%1$s %2$s", <<JsonDeserialize("books.json").count, IOExec(<<"cat", "books.json">>).exitValue>>, "books.csv")\n====\n');
        fs.writeFileSync(pathOf("Books.cfg"), "");
        fs.writeFileSync(pathOf("books.json"), '{"count": 3}');
        await vscode.window.showTextDocument(vscode.Uri.file(pathOf("Books.tla")), vscode.ViewColumn.One);
        await until(() => vscode.window.activeTextEditor?.document.fileName.endsWith("Books.tla"), "editor of the module");
        const settings = vscode.workspace.getConfiguration("vet");
        await settings.update("tlaConfirmSideEffects", false, vscode.ConfigurationTarget.Global);
        const before = latestNumber();
        await command("tla.checkModel");
        await finished(before + 1);
        await settings.update("tlaConfirmSideEffects", true, vscode.ConfigurationTarget.Global);
        assert.match(JSON.stringify(history.runs[0]), /ASSUME has no counterexample/);
        assert.strictEqual(fs.readFileSync(pathOf("books.csv"), "utf8"), "3 0\n");
    });
    await step("check a TLA+ module", async () => {
        const lamp = vscode.Uri.file(pathOf("Lamp.tla"));
        const lampEditor = await vscode.window.showTextDocument(lamp, vscode.ViewColumn.One);
        assert.strictEqual(lampEditor.document.languageId, "tlaplus");
        const before = latestNumber();
        const lenses = await until(async () => {
            const found = await vscode.commands.executeCommand("vscode.executeCodeLensProvider", lamp);
            return found.length === 2 && found;
        }, "links of the module");
        await vscode.commands.executeCommand(lenses[0].command.command);
        const all = await checked(before + 1, "OnAfterPress", "noCounterexample");
        assert.strictEqual(all.result[0].text, "OnAfterPress has no counterexample.");
        const [{ title, commands, notes }] = history.runs;
        assert.deepStrictEqual([title, commands.map(card => card.title)], ["Check Lamp", ["OnAfterPress", "Deadlock", "What the model can do"]]);
        assert.match(notes[0], /^8 different states/);
        await command("tla.openLatestInstance");
        await until(() => /example\d+\.xml$/.test(visualizer.results.shownFile), "example of the TLA+ model");
        const { variables: example } = await until(() => visualizer.viewMessages.find(({ method }) => method === "showViz")?.data, "steps of the example");
        assert.deepStrictEqual(example.predicates.map(names => names[0]).slice(0, 4), ["Press", "Press", "Press", "Break"]);
        await command("tla.simulateModel");
        await checked(before + 2, "OnAfterPress", "noCounterexample");
        assert.strictEqual(history.runs[0].title, "Simulate Lamp");
        const symbols = await vscode.commands.executeCommand("vscode.executeDocumentSymbolProvider", lamp);
        const names = symbols.filter(({ kind }) => kind === vscode.SymbolKind.Function).map(({ name }) => name);
        await choose("tla.checkReachability", [names.indexOf("IsOff")]);
        const off = await checked(before + 3, "IsOff stays reachable", "counterexample");
        assert.match(off.states, /status = "broken"/);
        const { link } = off.result[0], { results, actionsOfPage } = visualizer;
        traceLink = link;
        actionsOfPage.get("openResult")({ link });
        await until(() => results.shownFile === fs.realpathSync(link.slice(5)), "trace of the TLA+ model");
        const { variables } = visualizer.viewMessages.find(({ method }) => method === "showViz").data;
        assert.deepStrictEqual([variables.predicates[0], variables.hasEnd], [["Break"], true]);
        const setMode = mode => actionsOfPage.get("vizAction")({ id: visualizer.shownId, action: "mode", mode });
        await setMode("sequence");
        const { sequence } = await until(() => visualizer.viewMessages.findLast(({ method, data }) => method === "showViz" && data.mode === "sequence")?.data, "sequence of the TLA+ model");
        assert.deepStrictEqual(sequence.things.map(({ name, group }) => group + "." + name).sort(), Object.values(variables.states[0]).map(({ name }) => name).sort());
        await setMode("viz");
        await actionsOfPage.get("openStepSource")({ id: visualizer.shownId });
        const { document, selection } = vscode.window.activeTextEditor;
        assert.match(document.lineAt(selection.active.line).text, /^Break ==/);
        await vscode.window.showTextDocument(lamp, vscode.ViewColumn.One);
        await command("tla.checkClosure");
        await checked(before + 4, "The fairness of Lamp is machine-closed", "noCounterexample");
    });
    await step("define the containments of a TLA+ trace in a .view file", async () => {
        const { actionsOfPage, results } = visualizer;
        const viewIn = mode => until(() => visualizer.viewMessages.findLast(({ method, data }) => method === "showViz" && data.mode === mode)?.data, "view " + mode);
        const setMode = mode => actionsOfPage.get("vizAction")({ id: visualizer.shownId, action: "mode", mode });
        actionsOfPage.get("openResult")({ link: traceLink });
        await until(() => results.shownFile === fs.realpathSync(traceLink.slice(5)), "the trace of the TLA+ model");
        await setMode("sequence");
        const viewFile = pathOf("Lamp.tla").replace(/\.tla$/, ".view"), fileIn = async () => (await viewIn("sequence")).viewFile;
        assert.strictEqual(await fileIn(), null);
        await actionsOfPage.get("createViewFile")();
        const text = fs.readFileSync(viewFile, "utf8");
        assert.ok(text.startsWith("// Containment view of ") && text.includes("Lamp"), text.slice(0, 60));
        assert.ok(vscode.window.visibleTextEditors.some(({ document }) => document.fileName === viewFile));
        await until(async () => await fileIn() !== null, "the cards of the view file");
        // A line with a name that the model does not have gets a warning at its line.
        fs.writeFileSync(viewFile, "Nonsense contains Something\n");
        const problems = await until(() => vscode.languages.getDiagnostics(vscode.Uri.file(viewFile)).length > 0
            && vscode.languages.getDiagnostics(vscode.Uri.file(viewFile)), "the problem of the view file");
        assert.deepStrictEqual(problems.map(({ message, range }) => [message, range.start.line]), [["Unknown name: Nonsense", 0]]);
        fs.rmSync(viewFile);
        await until(async () => await fileIn() === null, "the cards without the view file");
        await setMode("viz");
    });
    await step("show the text that a TLA+ module without variables prints", async () => {
        // Without the other columns, the module that is shown is the active editor.
        await vscode.commands.executeCommand("workbench.action.closeEditorsInOtherGroups");
        const module = pathOf("Sum.tla");
        fs.writeFileSync(module, "---- MODULE Sum ----\nEXTENDS Integers, TLC\nSpec == PrintT(1 + 1) /\\ [][FALSE]_TRUE\n====\n");
        fs.writeFileSync(module.replace(".tla", ".cfg"), "SPECIFICATION Spec\n");
        await vscode.window.showTextDocument(vscode.Uri.file(module), vscode.ViewColumn.One);
        await until(() => vscode.window.activeTextEditor?.document.fileName === module, "editor of the module");
        const before = latestNumber();
        await command("tla.checkModel");
        const run = await until(() => latestNumber() > before && !history.runs[0].running && history.runs[0], "result without variables");
        assert.deepStrictEqual([run.title, run.printed, run.commands], ["Check Sum", "2", []]);
        assert.match(run.notes[0], /^1 different states/);
    });
    await step("check a module with the files of the TLA+ Toolbox", async () => {
        const folder = pathOf("toolbox"), module = path.join(folder, "Lamp.tla");
        fs.mkdirSync(folder);
        fs.copyFileSync(pathOf("Lamp.tla"), module);
        fs.writeFileSync(path.join(folder, "MC.tla"), "---- MODULE MC ----\nEXTENDS Lamp, TLC\nconst_1 == 3\n====\n");
        fs.writeFileSync(path.join(folder, "MC.cfg"), "CONSTANT MaxPresses <- const_1\nSPECIFICATION Spec\nINVARIANT OnAfterPress\n");
        await vscode.window.showTextDocument(vscode.Uri.file(module), vscode.ViewColumn.One);
        await until(() => vscode.window.activeTextEditor?.document.fileName === module, "editor of the module");
        const before = latestNumber();
        await command("tla.checkModel");
        const run = await until(() => latestNumber() > before && !history.runs[0].running && history.runs[0], "result with the Toolbox files");
        assert.strictEqual(run.title, "Check Lamp");
        assert.deepStrictEqual(run.commands.map(({ outcome }) => outcome), ["noCounterexample", "noCounterexample", "example"]);
    });
    await step("replace the shown trace after a new run", async () => {
        const check = async (name, next) => {
            const module = pathOf(name + ".tla"), before = latestNumber();
            fs.writeFileSync(module, `---- MODULE ${name} ----\nEXTENDS Naturals\nVARIABLE x\nInit == x = 0\nNext == ${next}\nSpec == Init /\\ [][Next]_x\n====\n`);
            fs.writeFileSync(module.replace(".tla", ".cfg"), "SPECIFICATION Spec\n");
            await vscode.window.showTextDocument(vscode.Uri.file(module), vscode.ViewColumn.One);
            await until(() => vscode.window.activeTextEditor?.document.fileName === module, "editor of " + name);
            await command("tla.checkModel");
            await finished(before + 1);
            return history.runs[0].commands;
        };
        const isShown = link => until(() => visualizer.results.link === link && visualizer.viewMessages.some(({ method, data }) => method === "showViz" && data.file === fs.realpathSync(link.slice(5))), "trace " + link);
        const linkOf = cards => cards.flatMap(card => card.result).find(({ link }) => link).link;
        const first = linkOf(await check("Stops", "x < 2 /\\ x' = x + 1"));
        visualizer.actionsOfPage.get("openResult")({ link: first });
        await isShown(first);
        const [error] = await check("Adds", "x' = x + \"a\"");
        assert.deepStrictEqual([error.title, error.outcome], ["Evaluation of the model", "error"]);
        assert.match(error.result[0].text, /^Adds\.tla:5:/);
        await isShown(error.result[0].link);
        await check("Broken", "x' = (");
        await until(() => !visualizer.hasInstance, "no trace after a run without one");
    });
    await step("check a TLA+ module from its configuration file", async () => {
        const file = vscode.Uri.file(pathOf("Lamp.cfg"));
        await vscode.window.showTextDocument(file, vscode.ViewColumn.One);
        const lenses = await until(async () => {
            const found = await vscode.commands.executeCommand("vscode.executeCodeLensProvider", file);
            return found?.length === 2 && found;
        }, "links above the configuration file");
        assert.deepStrictEqual(lenses.map(({ command }) => command.command), ["vet.tla.checkModel", "vet.tla.simulateModel"]);
        const before = latestNumber();
        await command("tla.checkModel");
        const run = await until(() => latestNumber() > before && !history.runs[0].running && history.runs[0], "result for the configuration file");
        assert.strictEqual(run.title, "Check Lamp");
    });
    await step("errors and definitions in a TLA+ module", async () => {
        const lamp = vscode.Uri.file(pathOf("Lamp.tla"));
        const lampEditor = await vscode.window.showTextDocument(lamp, vscode.ViewColumn.One);
        assert.deepStrictEqual(vscode.languages.getDiagnostics(lamp), []);
        const tokens = await vscode.commands.executeCommand("_workbench.captureSyntaxTokens", lamp);
        const wordsWith = scope => tokens.filter(({ t }) => t.includes(scope)).map(({ c }) => c.trim());
        assert.deepStrictEqual(wordsWith("entity.name.function"), ["Init", "Press", "Break", "Spec", "OnAfterPress", "IsOff"]);
        assert.deepStrictEqual(wordsWith("storage.type"), ["CONSTANT", "VARIABLES"]);
        assert.deepStrictEqual(wordsWith("constant.numeric"), ["0", "1", "0"]);
        assert.ok(wordsWith("comment.line").some(text => /it stays dark/.test(text)));
        const [place] = await vscode.commands.executeCommand("vscode.executeDefinitionProvider", lamp, new vscode.Position(6, 9));
        assert.strictEqual((place.range ?? place.targetRange).start.line, 4);
        await lampEditor.edit(edit => edit.insert(new vscode.Position(6, 0), "Dark == lamp\n"));
        const [error] = await until(() => {
            const found = vscode.languages.getDiagnostics(lamp);
            return found.length && found;
        }, "error in the module");
        assert.strictEqual(error.message, "The name lamp is not known");
        await vscode.commands.executeCommand("workbench.action.files.revert");
    });
    const shownTrace = async card => {
        const { link } = card.result.find(({ link }) => link);
        visualizer.actionsOfPage.get("openResult")({ link });
        await until(() => visualizer.results.shownFile === fs.realpathSync(link.slice(5)), "trace " + link);
        return visualizer.viewMessages.find(({ method }) => method === "showViz").data.variables;
    };
    const checkedTank = async configuration => {
        fs.writeFileSync(pathOf("Tank.cfg"), "SPECIFICATION Spec\n" + configuration);
        await openModel("Tank.tla");
        const before = latestNumber();
        await command("tla.checkModel");
        await finished(before + 1);
        return history.runs[0].commands[0];
    };
    await step("show the counterexample of an invariant", async () => {
        const card = await checkedTank("INVARIANT IsNeverFull\n");
        assert.deepStrictEqual([card.title, card.outcome], ["IsNeverFull", "counterexample"]);
        assert.match(card.states, /level = 3/);
        const trace = await shownTrace(card);
        assert.deepStrictEqual(trace.predicates.slice(0, 3), [["Fill"], ["Fill"], ["Fill"]]);
    });
    await step("show a counterexample that repeats steps", async () => {
        const card = await checkedTank("PROPERTY BecomesFull\n");
        assert.deepStrictEqual([card.title, card.outcome], ["BecomesFull", "counterexample"]);
        const trace = await shownTrace(card);
        assert.ok(!trace.hasEnd);
        assert.ok(trace.loop < trace.states.length, "loop " + trace.loop);
    });
    await step("check a property that has no counterexample", async () => {
        const card = await checkedTank("INVARIANT IsWithinLimit\n");
        assert.deepStrictEqual([card.title, card.outcome], ["IsWithinLimit", "noCounterexample"]);
        assert.match(history.runs[0].notes[0], /^4 different states/);
    });
    await step("show the results and move them to a new window", async () => {
        await command("tla.showResults");
        await until(() => visualizer.isShown, "the results page");
        await command("tla.moveResultsToNewWindow");
        await until(() => visualizer.pageIsReady, "the page in the new window");
        await command("tla.openLatestInstance");
        await until(() => visualizer.results.shownFile, "an instance in the new window");
    });
    await step("stop a run", async () => {
        const before = latestNumber();
        await openModel("Counter.tla");
        void command("tla.checkModel");
        await until(() => latestNumber() > before && history.isRunning, "start of the run");
        await command("tla.stopRun");
        await finished(before + 1);
        assert.ok(outcomes().every(outcome => outcome === "stopped"), JSON.stringify(outcomes()));
        assert.strictEqual((await checkedTank("INVARIANT IsWithinLimit\n")).outcome, "noCounterexample");
    });
}

exports.run = runOf(scenario);
