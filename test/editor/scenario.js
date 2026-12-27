// What a user does with a model, with the language server of the extension.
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

async function scenario() {
    const file = vscode.Uri.file(path.join(process.env.ALLOY_TEST_MODELS, "lights.als"));
    const editor = await vscode.window.showTextDocument(file);
    const session = await vscode.extensions.getExtension("Buffadoo.vet").activate();
    const { history, visualizer } = session;
    const command = (name, ...parameters) => vscode.commands.executeCommand("vet." + name, ...parameters);
    const outcomes = () => history.runs[0].commands.map(({ outcome }) => outcome);
    const finished = number => until(() => history.runs[0]?.number === number && !history.isRunning, "run " + number);
    const step = async (name, action) => { await action(); report("ok: " + name); };

    await step("links above the commands", async () => {
        const lenses = await until(async () => {
            const found = await vscode.commands.executeCommand("vscode.executeCodeLensProvider", file);
            return found.length === 3 && found;
        }, "lenses");
        assert.deepStrictEqual(lenses.map(lens => lens.command.title), ["$(play) Run", "$(play) Check", "$(play) Check"]);
        await vscode.commands.executeCommand(lenses[0].command.command, ...lenses[0].command.arguments);
        await finished(1);
        assert.deepStrictEqual(outcomes(), ["instance"]);
    });
    await step("run all commands", async () => {
        await command("runAllCommands");
        await finished(2);
        assert.deepStrictEqual(outcomes(), ["instance", "counterexample", "noCounterexample"]);
    });
    await step("run the command at the cursor", async () => {
        editor.selection = new vscode.Selection(8, 3, 8, 3);
        await command("runCommandAtCursor");
        await finished(3);
        assert.deepStrictEqual(outcomes(), ["counterexample"]);
    });
    await step("run the latest command again", async () => {
        await command("runLatestCommandAgain");
        await finished(4);
        assert.deepStrictEqual(outcomes(), ["counterexample"]);
    });
    await step("run a changed model that was not saved", async () => {
        await editor.edit(edit => edit.replace(new vscode.Range(5, 0, 5, 0), "fact { no Light }\n"));
        editor.selection = new vscode.Selection(9, 3, 9, 3);
        await command("runCommandAtCursor");
        await finished(5);
        assert.deepStrictEqual(outcomes(), ["noCounterexample"]);
        await vscode.commands.executeCommand("undo");
        await editor.document.save();
    });
    await step("links on the keywords", async () => {
        const settings = vscode.workspace.getConfiguration("vet");
        await settings.update("runLinkPlace", "onKeyword", true);
        const links = await vscode.commands.executeCommand("vscode.executeLinkProvider", file);
        assert.ok(links.some(link => link.target?.toString(true).startsWith("command:vet.runCommand?[")), JSON.stringify(links));
        assert.strictEqual((await vscode.commands.executeCommand("vscode.executeCodeLensProvider", file)).length, 0);
        await settings.update("runLinkPlace", undefined, true);
    });
    await step("language features", async () => {
        const place = new vscode.Position(6, 31);
        const symbols = await vscode.commands.executeCommand("vscode.executeDocumentSymbolProvider", file);
        assert.ok(symbols.length > 3);
        const references = await vscode.commands.executeCommand("vscode.executeReferenceProvider", file, new vscode.Position(3, 5));
        assert.ok(references.length > 3, "references " + references.length);
        assert.ok((await vscode.commands.executeCommand("vscode.executeDefinitionProvider", file, new vscode.Position(4, 16))).length > 0);
    });
    await step("open the latest instance", async () => {
        await command("runAllCommands");
        await finished(6);
        await command("openLatestInstance");
        await until(() => visualizer.isShown, "visualizer");
        await until(() => vscode.window.tabGroups.all.some(group =>
            group.tabs.some(tab => /^Visualizer: /.test(tab.label))), "title of the visualizer");
    });
    await step("walk through the instances", async () => {
        const links = history.instanceLinks.slice(0, 2), { results, actionsOfPage } = visualizer;
        const shows = link => until(() => results.shownLink === link && results.shownFile
            && fs.realpathSync(link.slice(5)) === results.shownFile, link);
        actionsOfPage.get("openResult")({ link: links[0] });
        await shows(links[0]);
        // The first of these instances is skipped when the second comes while it opens.
        actionsOfPage.get("openResult")({ link: links[1] });
        actionsOfPage.get("openResult")({ link: links[0] });
        actionsOfPage.get("openResult")({ link: links[1] });
        await shows(links[1]);
    });
    await step("highlight the predicate of the shown step", async () => {
        const { stepHighlight } = visualizer;
        const [source] = await until(() => stepHighlight.sources.length > 0 && stepHighlight.sources, "source of the step");
        assert.strictEqual(source.text, "pred switch[l: Light] { l.shows' != l.shows }");
        assert.strictEqual(source.file, fs.realpathSync(file.fsPath));
        assert.strictEqual(source.parameters.length, 1);
        assert.deepStrictEqual(source.expressions.map(({ tuples }) => tuples.length), [1, 1]);
        assert.notDeepStrictEqual(source.expressions[0].tuples, source.expressions[1].tuples);
        editor.selection = new vscode.Selection(0, 0, 0, 0);
        await visualizer.actionsOfPage.get("openStepSource")({ id: visualizer.shownId });
        assert.strictEqual(vscode.window.activeTextEditor.document.fileName, file.fsPath);
        assert.strictEqual(vscode.window.activeTextEditor.selection.active.line, source.firstLine - 1);
    });
    const showStep = state => visualizer.actionsOfPage.get("vizAction")({ id: visualizer.shownId, action: "showState", state });
    const columnsWithModel = () => vscode.window.visibleTextEditors
        .filter(({ document }) => document.fileName === file.fsPath).map(({ viewColumn }) => viewColumn);
    await step("leave the model closed until a double click on a step", async () => {
        const { panel, stepHighlight, actionsOfPage } = visualizer;
        await vscode.commands.executeCommand("workbench.action.closeActiveEditor");
        panel.reveal(panel.viewColumn, false);
        await until(() => panel.active && columnsWithModel().length === 0, "closed model");
        const before = stepHighlight.shownStep;
        await showStep(1);
        await until(() => stepHighlight.shownStep !== before, "other step");
        await new Promise(resolve => setTimeout(resolve, 500));
        assert.deepStrictEqual(columnsWithModel(), []);
        await actionsOfPage.get("openStepSource")({ id: visualizer.shownId });
        assert.strictEqual(columnsWithModel().length, 1);
        assert.notStrictEqual(columnsWithModel()[0], panel.viewColumn);
    });
    await step("draw the graphs for an export and for the theme of Java Alloy", async () => {
        const { actionsOfPage, results } = visualizer, link = results.shownLink;
        const [other] = history.instanceLinks.filter(name => name !== link);
        const view = () => visualizer.viewMessages.find(({ method }) => method === "showViz").data;
        const isDrawn = () => view().panes[0].width > 0;
        const open = async name => {
            actionsOfPage.get("openResult")({ link: name });
            await until(() => results.shownFile === fs.realpathSync(name.slice(5)), name);
        };
        assert.ok(view().panes[0].graph.boxes.length > 0);
        assert.ok(!isDrawn());
        await actionsOfPage.get("exportDialog")({ id: view().id, pane: 0 });
        assert.ok(isDrawn());
        await open(other);
        assert.ok(!isDrawn());
        const settings = vscode.workspace.getConfiguration("vet");
        await settings.update("modernTheme", false, vscode.ConfigurationTarget.Global);
        await until(isDrawn, "drawing after the change of the theme");
        await open(link);
        assert.ok(isDrawn());
        await settings.update("modernTheme", undefined, vscode.ConfigurationTarget.Global);
        await until(() => !isDrawn(), "no drawing in the modern theme");
        actionsOfPage.get("fileMenu")({ id: view().id, item: "closeAll" });
        await until(() => results.shownLink === undefined, "no instance");
        assert.ok(visualizer.isShown);
    });
    await step("close the window and show the results again", async () => {
        visualizer.panel.dispose();
        await until(() => !visualizer.isShown, "closed window");
        await new Promise(resolve => setTimeout(resolve, 500));
        assert.ok(!visualizer.isShown, "the window opened again");
        await command("showResults");
        assert.ok(visualizer.isShown);
    });
    await step("move the results to a new window", async () => {
        await command("moveResultsToNewWindow");
        await until(() => visualizer.pageIsReady, "page in the new window");
        await command("openLatestInstance");
        await until(() => visualizer.results.shownFile, "instance in the new window");
        const { panel } = visualizer;
        await until(() => columnsWithModel().some(column => column > panel.viewColumn), "model next to the visualizer in the new window");
        assert.ok(panel.visible);
        await vscode.window.showTextDocument(file, vscode.ViewColumn.One);
    });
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
    // The lists have the predicates in the order of the server.
    const placeIn = async fileName => {
        const model = vscode.Uri.file(path.join(process.env.ALLOY_TEST_MODELS, fileName));
        await vscode.window.showTextDocument(model, vscode.ViewColumn.One);
        const symbols = await vscode.commands.executeCommand("vscode.executeDocumentSymbolProvider", model);
        const names = symbols.filter(({ kind }) => kind === vscode.SymbolKind.Boolean).map(({ name }) => name).filter(name => name !== "$$Default");
        return (name, without) => names.filter(other => other !== without).indexOf(name);
    };
    await step("check a refinement and a reachability", async () => {
        const place = await placeIn("lamp.als");
        await choose("checkRefinement", [place("colourChangesInEachStep"), place("colourSelectedAtStart", "colourChangesInEachStep"), 0, 1]);
        const failed = await checked(7, "colourChangesInEachStep refines colourSelectedAtStart state by state", "counterexample");
        assert.match(failed.result[0].text, /^colourSelectedAtStart does not allow the state in which this trace of colourChangesInEachStep starts\.$/);
        const [link] = history.instanceLinks, { results, actionsOfPage } = visualizer;
        assert.strictEqual(link, "XML: " + failed.result[0].link.slice(5));
        actionsOfPage.get("openResult")({ link });
        await until(() => results.shownFile === fs.realpathSync(link.slice(5)), "trace of the counterexample");
        const view = () => visualizer.viewMessages.find(({ method }) => method === "showViz").data;
        assert.ok(view().variables.predicates.length > 0);
        await vscode.env.clipboard.writeText("");
        await actionsOfPage.get("copyRun")({ number: 7 });
        const text = await until(() => vscode.env.clipboard.readText(), "copied run");
        assert.match(text, /^# Run 7\n\n## colourChangesInEachStep refines[^]*\nState 0\n[^]*\nStep 1 to state 1: /);
        await until(() => results.shownFile === fs.realpathSync(link.slice(5)), "the shown instance after the copy");
        // The previous choices are now the first ones.
        await choose("checkRefinement", [1 + place("colourSelectedInStep", "colourChangesInEachStep"), 0], 2, 1);
        await checked(8, "colourSelectedInStep refines colourSelectedAtStart hiding selectedColour", "noCounterexample");
        await choose("checkReachability", [place("isOff"), 0]);
        await checked(9, "isOff stays reachable", "noCounterexample");
        await choose("checkReachability", [0, 1 + place("colourSelectedInStep", "isOff")]);
        const late = await checked(10, "isOff stays reachable within colourSelectedInStep", "counterexample");
        assert.match(late.states, /State 1/);
    });
    await step("check a machine closure", async () => {
        const place = await placeIn("lamp.als");
        await choose("checkClosure", [place("eventuallyRed"), 0]);
        await checked(11, "eventuallyRed is machine-closed", "noCounterexample");
        await choose("checkClosure", [0, 1 + place("colourSelectedInStep", "eventuallyRed")]);
        const green = await checked(12, "eventuallyRed is machine-closed within colourSelectedInStep", "counterexample");
        assert.match(green.states, /State 1\n  shown = \{Green/);
    });
    if (process.env.ALLOY_TEST_WAIT) {
        await vscode.commands.executeCommand("workbench.action.closeSidebar");
        await new Promise(resolve => setTimeout(resolve, Number(process.env.ALLOY_TEST_WAIT)));
    }
    await step("parse tree and metamodel", async () => {
        await vscode.window.showTextDocument(file, vscode.ViewColumn.One);
        await command("showParseTree");
        await vscode.window.showTextDocument(file, vscode.ViewColumn.One);
        await command("showMetamodel");
        await finished(13);
        assert.strictEqual(history.runs[0].commands[0].title, "Metamodel");
    });
    await step("a model with a syntax error", async () => {
        await editor.document.save();
        const other = await vscode.window.showTextDocument(file, vscode.ViewColumn.One);
        await other.edit(edit => edit.insert(new vscode.Position(0, 0), "sig {\n"));
        await until(() => vscode.languages.getDiagnostics(file).length > 0, "diagnostics");
        void command("runAllCommands");
        await new Promise(resolve => setTimeout(resolve, 1000));
        assert.strictEqual(history.runs[0].number, 13);
        await vscode.commands.executeCommand("workbench.action.files.revert");
    });
    await step("a value sig with too few atoms", async () => {
        const snapshots = vscode.Uri.file(path.join(process.env.ALLOY_TEST_MODELS, "snapshots.als"));
        await vscode.window.showTextDocument(snapshots, vscode.ViewColumn.One);
        await command("runAllCommands");
        await finished(14);
        assert.deepStrictEqual(outcomes(), ["counterexample", "noCounterexample"]);
        const [warning] = await until(() => {
            const found = vscode.languages.getDiagnostics(snapshots);
            return found.length && found;
        }, "warning");
        assert.match(warning.message, /^Snapshot can have 4 values in this scope, but its scope is 1/);
        assert.deepStrictEqual([warning.severity, warning.range.start.line], [vscode.DiagnosticSeverity.Warning, 12]);
    });
    await step("titles of commands without a name", async () => {
        const model = vscode.Uri.file(path.join(process.env.ALLOY_TEST_MODELS, "unnamed.als"));
        await vscode.window.showTextDocument(model);
        await command("runAllCommands");
        await finished(15);
        assert.deepStrictEqual(history.runs[0].commands.map(({ title }) => title),
            ["Run { some Key } for 2", "Run hasKeys for 3", "Check { no Key }"]);
    });
    await step("a model in a Markdown file", async () => {
        const model = vscode.Uri.file(path.join(process.env.ALLOY_TEST_MODELS, "keys.md"));
        await vscode.window.showTextDocument(model);
        const [lens] = await until(async () => {
            const found = await vscode.commands.executeCommand("vscode.executeCodeLensProvider", model);
            return found.length === 1 && found;
        }, "lens in Markdown");
        assert.strictEqual(lens.range.start.line, 12);
        await vscode.commands.executeCommand(lens.command.command, ...lens.command.arguments);
        await finished(16);
        assert.deepStrictEqual(history.runs[0].commands.map(({ title, outcome }) => [title, outcome]),
            [["Run { some Key } for 2", "instance"]]);
    });
    await step("hide a variable of an opened file", async () => {
        const place = await placeIn("library.als");
        await choose("checkRefinement", [place("oneBookIsLent"), place("lentBookHasBorrower", "oneBookIsLent")], 2, 0);
        await checked(17, "oneBookIsLent refines lentBookHasBorrower hiding books/Book.borrower", "noCounterexample");
    });
    await step("find possible steps with enabled", async () => {
        const showModel = async fileName => {
            const model = vscode.Uri.file(path.join(process.env.ALLOY_TEST_MODELS, fileName));
            await vscode.window.showTextDocument(model, vscode.ViewColumn.One);
            return model;
        };
        const kitchen = await showModel("kitchen.als");
        await command("runAllCommands");
        await finished(18);
        assert.deepStrictEqual(outcomes(),
            ["noCounterexample", "counterexample", "counterexample", "noCounterexample", "counterexample", "noCounterexample"]);
        const alarm = await showModel("alarm.als");
        await command("runAllCommands");
        await finished(19);
        assert.deepStrictEqual(outcomes(), ["instance"]);
        const place = await placeIn("door.als");
        await choose("checkReachability", [place("doorCanOpen"), 1 + place("doorOpensAndCloses", "doorCanOpen")]);
        await checked(20, "doorCanOpen stays reachable within doorOpensAndCloses", "noCounterexample");
        await choose("checkReachability", [0, 1 + place("doorOnlyOpens", "doorCanOpen")]);
        await checked(21, "doorCanOpen stays reachable within doorOnlyOpens", "counterexample");
        await choose("checkClosure", [place("doorOpensWhenPossible"), 1 + place("doorOpensAndCloses", "doorOpensWhenPossible")]);
        await checked(22, "doorOpensWhenPossible is machine-closed within doorOpensAndCloses", "noCounterexample");
        await choose("checkRefinement", [place("doorOpensAndCloses"), place("someStepIsPossible", "doorOpensAndCloses"), 0, 0]);
        await checked(23, "doorOpensAndCloses refines someStepIsPossible", "noCounterexample");
        for (const model of [kitchen, alarm, vscode.window.activeTextEditor.document.uri])
            assert.deepStrictEqual(vscode.languages.getDiagnostics(model), []);
        const wordsWithScope = async model => (await vscode.commands.executeCommand("_workbench.captureSyntaxTokens", model))
            .filter(({ t }) => t.includes("keyword.control.temporal")).map(({ c }) => c);
        assert.strictEqual((await wordsWithScope(kitchen)).filter(word => word === "enabled").length, 2);
        assert.deepStrictEqual(await wordsWithScope(alarm), []);
    });
    await step("run with the settings for the solver, overflow and recursion", async () => {
        const settings = vscode.workspace.getConfiguration("vet");
        const numbers = vscode.Uri.file(path.join(process.env.ALLOY_TEST_MODELS, "numbers.als"));
        const runAll = async () => {
            const before = history.runs[0].number;
            await vscode.window.showTextDocument(numbers);
            await command("runAllCommands");
            await until(() => history.runs[0].number > before && !history.isRunning, "run of numbers.als");
        };
        await runAll();
        // With the default settings, a predicate that calls itself is an error.
        assert.deepStrictEqual(outcomes(), ["stopped", "noInstance"]);
        for (const solver of ["minisat", "minisat.prover", "glucose", "cadical"]) {
            await settings.update("solver", solver, true);
            await settings.update("recursionDepth", 1, true);
            await settings.update("preventOverflow", true, true);
            await runAll();
            assert.deepStrictEqual(outcomes(), ["instance", "noInstance"], solver);
            await settings.update("preventOverflow", false, true);
            await runAll();
            assert.deepStrictEqual(outcomes(), ["instance", "instance"], solver);
        }
        for (const name of ["solver", "recursionDepth", "preventOverflow"])
            await settings.update(name, undefined, true);
    });
    await step("read and write files in the folder of a TLA+ module", async () => {
        const pathOf = name => path.join(process.env.ALLOY_TEST_MODELS, name);
        fs.writeFileSync(pathOf("Books.tla"), '---- MODULE Books ----\nEXTENDS Json, CSV, IOUtils\nASSUME CSVWrite("%1$s %2$s", <<JsonDeserialize("books.json").count, IOExec(<<"cat", "books.json">>).exitValue>>, "books.csv")\n====\n');
        fs.writeFileSync(pathOf("Books.cfg"), "");
        fs.writeFileSync(pathOf("books.json"), '{"count": 3}');
        await vscode.window.showTextDocument(vscode.Uri.file(pathOf("Books.tla")), vscode.ViewColumn.One);
        await until(() => vscode.window.activeTextEditor?.document.fileName.endsWith("Books.tla"), "editor of the module");
        const before = history.runs[0].number;
        await command("tla.checkModel");
        await finished(before + 1);
        assert.match(JSON.stringify(history.runs[0]), /ASSUME has no counterexample/);
        assert.strictEqual(fs.readFileSync(pathOf("books.csv"), "utf8"), "3 0\n");
    });
    await step("check a TLA+ module", async () => {
        const lamp = vscode.Uri.file(path.join(process.env.ALLOY_TEST_MODELS, "Lamp.tla"));
        const lampEditor = await vscode.window.showTextDocument(lamp, vscode.ViewColumn.One);
        assert.strictEqual(lampEditor.document.languageId, "tlaplus");
        const before = history.runs[0].number;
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
        actionsOfPage.get("openResult")({ link });
        await until(() => results.shownFile === fs.realpathSync(link.slice(5)), "trace of the TLA+ model");
        const { variables } = visualizer.viewMessages.find(({ method }) => method === "showViz").data;
        assert.deepStrictEqual([variables.predicates[0], variables.hasEnd], [["Break"], true]);
        await actionsOfPage.get("openStepSource")({ id: visualizer.shownId });
        const { document, selection } = vscode.window.activeTextEditor;
        assert.match(document.lineAt(selection.active.line).text, /^Break ==/);
        await vscode.window.showTextDocument(lamp, vscode.ViewColumn.One);
        await command("tla.checkClosure");
        await checked(before + 4, "The fairness of Lamp is machine-closed", "noCounterexample");
    });
    await step("show the text that a TLA+ module without variables prints", async () => {
        // Without the other columns, the module that is shown is the active editor.
        await vscode.commands.executeCommand("workbench.action.closeEditorsInOtherGroups");
        const module = path.join(process.env.ALLOY_TEST_MODELS, "Sum.tla");
        fs.writeFileSync(module, "---- MODULE Sum ----\nEXTENDS Integers, TLC\nSpec == PrintT(1 + 1) /\\ [][FALSE]_TRUE\n====\n");
        fs.writeFileSync(module.replace(".tla", ".cfg"), "SPECIFICATION Spec\n");
        await vscode.window.showTextDocument(vscode.Uri.file(module), vscode.ViewColumn.One);
        await until(() => vscode.window.activeTextEditor?.document.fileName === module, "editor of the module");
        const before = history.runs[0].number;
        await command("tla.checkModel");
        const run = await until(() => history.runs[0].number > before && !history.runs[0].running && history.runs[0], "result without variables");
        assert.deepStrictEqual([run.title, run.printed, run.commands], ["Check Sum", "2", []]);
        assert.match(run.notes[0], /^1 different states/);
    });
    await step("check a module with the files of the TLA+ Toolbox", async () => {
        const folder = path.join(process.env.ALLOY_TEST_MODELS, "toolbox"), module = path.join(folder, "Lamp.tla");
        fs.mkdirSync(folder);
        fs.copyFileSync(path.join(process.env.ALLOY_TEST_MODELS, "Lamp.tla"), module);
        fs.writeFileSync(path.join(folder, "MC.tla"), "---- MODULE MC ----\nEXTENDS Lamp, TLC\nconst_1 == 3\n====\n");
        fs.writeFileSync(path.join(folder, "MC.cfg"), "CONSTANT MaxPresses <- const_1\nSPECIFICATION Spec\nINVARIANT OnAfterPress\n");
        await vscode.window.showTextDocument(vscode.Uri.file(module), vscode.ViewColumn.One);
        await until(() => vscode.window.activeTextEditor?.document.fileName === module, "editor of the module");
        const before = history.runs[0].number;
        await command("tla.checkModel");
        const run = await until(() => history.runs[0].number > before && !history.runs[0].running && history.runs[0], "result with the Toolbox files");
        assert.strictEqual(run.title, "Check Lamp");
        assert.deepStrictEqual(run.commands.map(({ outcome }) => outcome), ["noCounterexample", "noCounterexample", "example"]);
    });
    await step("replace the shown trace after a new run", async () => {
        const check = async (name, next) => {
            const module = path.join(process.env.ALLOY_TEST_MODELS, name + ".tla"), before = history.runs[0].number;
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
        const file = vscode.Uri.file(path.join(process.env.ALLOY_TEST_MODELS, "Lamp.cfg"));
        await vscode.window.showTextDocument(file, vscode.ViewColumn.One);
        const lenses = await until(async () => {
            const found = await vscode.commands.executeCommand("vscode.executeCodeLensProvider", file);
            return found?.length === 2 && found;
        }, "links above the configuration file");
        assert.deepStrictEqual(lenses.map(({ command }) => command.command), ["vet.tla.checkModel", "vet.tla.simulateModel"]);
        const before = history.runs[0].number;
        await command("tla.checkModel");
        const run = await until(() => history.runs[0].number > before && !history.runs[0].running && history.runs[0], "result for the configuration file");
        assert.strictEqual(run.title, "Check Lamp");
    });
    await step("errors and definitions in a TLA+ module", async () => {
        const lamp = vscode.Uri.file(path.join(process.env.ALLOY_TEST_MODELS, "Lamp.tla"));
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
}

exports.run = async () => {
    const limit = new Promise((_, reject) => setTimeout(() => reject(new Error("The scenario takes too long.")),
        60000 + Number(process.env.ALLOY_TEST_WAIT || 0)));
    try {
        await Promise.race([scenario(), limit]);
        report("passed");
    } catch (error) {
        report("failed: " + error.stack);
        throw error;
    }
};
