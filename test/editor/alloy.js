// What a user does with an Alloy model, with the language server of the extension.
const assert = require("assert"), fs = require("fs"), path = require("path");
const vscode = require("vscode");
const { until, step, pathBeside, openModel, withDialogs, runOf } = require("./extensionWindow");

async function scenario({ history, visualizer, command, outcomes, finished, latestNumber, choose, checked }) {
    const file = await openModel("lights.als"), editor = vscode.window.activeTextEditor;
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
    await step("show the steps as a sequence", async () => {
        const setMode = mode => visualizer.actionsOfPage.get("vizAction")({ id: visualizer.shownId, action: "mode", mode });
        const viewIn = mode => until(() => visualizer.viewMessages.findLast(({ method, data }) => method === "showViz" && data.mode === mode)?.data, "view " + mode);
        await setMode("sequence");
        const { sequence, variables } = await viewIn("sequence");
        assert.ok(sequence.things.some(({ name }) => name.startsWith("Light")), JSON.stringify(sequence.things));
        assert.deepStrictEqual([sequence.states.length, sequence.steps.length], [variables.states.length, variables.states.length]);
        const viewFile = file.fsPath.replace(/\.als$/, ".view"), fileIn = async () => (await viewIn("sequence")).viewFile;
        assert.strictEqual(await fileIn(), null);
        await visualizer.actionsOfPage.get("createViewFile")();
        assert.ok(fs.readFileSync(viewFile, "utf8").startsWith("// Containment view of "));
        assert.ok(vscode.window.visibleTextEditors.some(({ document }) => document.fileName === viewFile));
        await until(async () => await fileIn() !== null, "cards of the view file");
        // A drag changes one line, as one step for undo, and keeps what the user did not save.
        const document = await vscode.workspace.openTextDocument(viewFile), derivedText = document.getText();
        const unsaved = new vscode.WorkspaceEdit(), sentence = "Colour contains Light";
        unsaved.insert(document.uri, new vscode.Position(0, 0), "// Mine\n");
        await vscode.workspace.applyEdit(unsaved);
        await visualizer.actionsOfPage.get("changeViewFile")({ sentence });
        assert.ok(fs.readFileSync(viewFile, "utf8").startsWith("// Mine\n" + derivedText.trimEnd()));
        assert.ok(fs.readFileSync(viewFile, "utf8").split("\n").includes(sentence));
        const lightIn = async isIn => until(async () => {
            const { things, states } = (await viewIn("sequence")).sequence.picture, light = things.findIndex(({ name }) => name.startsWith("Light"));
            return states.every(boxes => (boxes[light].holder !== null) === isIn) && { part: things[light].name, whole: things[states[0][light].holder?.thing]?.name };
        }, "light " + isIn);
        await visualizer.actionsOfPage.get("changeViewFile")(await lightIn(true));
        assert.ok(fs.readFileSync(viewFile, "utf8").split("\n").includes("// " + sentence));
        await lightIn(false);
        await vscode.commands.executeCommand("undo");
        assert.ok(document.getText().split("\n").includes(sentence));
        await document.save();
        await lightIn(true);
        const ownText = "Light contains Desk\nDesk in Light\n";
        fs.writeFileSync(viewFile, ownText);
        const problems = await until(() => vscode.languages.getDiagnostics(vscode.Uri.file(viewFile)).length > 0 && vscode.languages.getDiagnostics(vscode.Uri.file(viewFile)), "problem");
        assert.deepStrictEqual(problems.map(({ message, range }) => [message, range.start.line]), [["Unknown name: Desk", 0],
            ["Syntax: <whole> contains <part>", 1]]);
        await visualizer.actionsOfPage.get("createViewFile")();
        assert.strictEqual(fs.readFileSync(viewFile, "utf8"), ownText);
        await vscode.commands.executeCommand("workbench.action.closeActiveEditor");
        fs.rmSync(viewFile);
        await until(async () => await fileIn() === null, "cards without the view file");
        await setMode("viz");
        assert.strictEqual((await viewIn("viz")).sequence, null);
    });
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
    await step("export the graph of an instance to a PNG and to a PDF", async () => {
        const { actionsOfPage } = visualizer, view = () => visualizer.viewMessages.find(({ method }) => method === "showViz").data;
        await command("openLatestInstance");
        await until(() => visualizer.hasInstance && view(), "the instance for the export");
        const png = pathBeside(file, "export.png"), pdf = pathBeside(file, "export.pdf");
        await withDialogs({ showSaveDialog: async () => vscode.Uri.file(png) }, async () => {
            // The modern theme lays out the graphs only when an export asks for them.
            await actionsOfPage.get("exportDialog")({ id: view().id, pane: 0 });
            await until(() => view().panes[0].width > 0, "the drawing for the export");
            await actionsOfPage.get("exportImage")({ id: view().id, pane: 0, kind: "png", dpi: 72, scale: 1 });
            await until(() => fs.existsSync(png), "the PNG file");
        });
        assert.deepStrictEqual([...fs.readFileSync(png).subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], "a PNG file");
        assert.ok(fs.statSync(png).size > 1000, "a PNG file with a graph in it");
        await withDialogs({ showSaveDialog: async () => vscode.Uri.file(pdf) }, async () => {
            await actionsOfPage.get("exportImage")({ id: view().id, pane: 0, kind: "pdf", dpi: 72, scale: 1 });
            await until(() => fs.existsSync(pdf), "the PDF file");
        });
        assert.strictEqual(fs.readFileSync(pdf).subarray(0, 4).toString(), "%PDF", "a PDF file");
    });
    await step("change the theme of the visualizer", async () => {
        const { actionsOfPage } = visualizer, view = () => visualizer.viewMessages.find(({ method }) => method === "showViz").data;
        await actionsOfPage.get("vizAction")({ id: view().id, action: "openTheme" });
        const panel = await until(() => view().settingsOpen === 1 && view().themePanel, "the theme panel");
        assert.ok(panel.rows.length > 3, "the tree of the theme");
        assert.strictEqual(panel.selected, 0);
        // Selecting another row is the themeRow action that the page sends.
        await actionsOfPage.get("vizAction")({ id: view().id, action: "themeRow", row: 1 });
        await until(() => view().themePanel.selected === 1, "the selected row");
        // The save dialog is Java's question for the file of the theme.
        const theme = pathBeside(file, "export.thm");
        await withDialogs({ showSaveDialog: async () => vscode.Uri.file(theme) }, () =>
            actionsOfPage.get("themeMenu")({ id: view().id, item: "save", themeFile: "", changedStates: 0 }));
        await until(() => fs.existsSync(theme), "the theme file");
        assert.match(fs.readFileSync(theme, "utf8"), /^<\?xml /);
        await withDialogs({ showOpenDialog: async () => [vscode.Uri.file(theme)] }, () =>
            actionsOfPage.get("themeMenu")({ id: view().id, item: "load", themeFile: "", changedStates: 0 }));
        await until(() => view().themeFile === fs.realpathSync(theme), "the loaded theme");
        // The reset and the Magic Layout ask Java's questions, and clear the changes.
        const asked = [];
        await withDialogs({ showWarningMessage: async message => { asked.push(message); return "Yes, clear them"; } }, async () => {
            await actionsOfPage.get("themeMenu")({ id: view().id, item: "reset" });
            await until(() => view().themeFile === "", "the theme without changes");
            await actionsOfPage.get("themeMenu")({ id: view().id, item: "magic" });
            await new Promise(resolve => setTimeout(resolve, 500));
        });
        assert.deepStrictEqual(asked, ["Are you sure you wish to clear all your customizations?",
            "This will clear your original customizations. Are you sure?"]);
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
    await step("stop a run", async () => {
        const before = latestNumber();
        await openModel("party.als");
        void command("runAllCommands");
        await until(() => latestNumber() > before && history.isRunning, "start of the run");
        await command("stopRun");
        await finished(before + 1);
        assert.deepStrictEqual(outcomes(), ["stopped"]);
        await openModel("numbers.als");
        await command("runAllCommands");
        await finished(before + 2);
    });
}

exports.run = runOf(scenario);
