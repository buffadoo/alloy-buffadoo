const test = require("node:test"), assert = require("node:assert");
const {
    parseHostToWebviewMessage, parseWebviewToHostMessage, instanceMessage
} = require("../out/test/visualizer/webviewProtocol.js");

const textMeasures = {
    plain: [{ text: "a", width: 1, height: 2 }], bold: [],
    maxAscent: 9, maxAscentAndDescent: 12, id: 1,
    traceFont: { ascent: 10, digitWidths: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] }
};

const drawing = { width: 10, height: 20, commands: [["scale", 1, 1]] };
const trace = { states: [[], []], predicates: [[], []], loop: 0, before: 0, after: 1 };
const command = { title: "run", fullTitle: "", outcome: "instance", unexpected: false, activity: "", result: [{ text: "found" }], details: [] };
const run = { number: 3, running: false, commands: [command], notes: [] };

const view = {
    id: 1, mode: "viz", toolbar: [], instanceMenu: [], windowMenu: [], projection: {},
    typePanels: [], panes: [drawing], textPanes: [], tree: null, settingsOpen: 0, evaluator: null,
    themeFile: "", themeChangedStates: 0, themePanel: null, trace: { height: 12, commands: [["drawLine", 0, 0, 1, 1]] },
    variables: trace, sequence: null,
    file: "/tmp/a.xml", model: "/tmp/a.als", viewFile: null
};

const sizes = {
    id: 1, pane: 0, pixelWidth: 100, pixelHeight: 50, width: "1.0", height: "0.5",
    ratio: 2, totalWidth: 100, totalHeight: 50, scale: 1
};

const hostMessages = {
    measureTexts: { id: 1, plain: ["a"], bold: [] },
    showViz: view,
    closeViz: {},
    runs: { runs: [run], shownLink: "XML: a" },
    showGraph: { id: 1, pane: 0, ...drawing },
    exportDialog: sizes,
    exportDialogDone: { close: true },
    exportDone: { dpi: 72 },
    modernTheme: { on: true },
    renderPng: { id: 1, pane: 0, scale: 1, dpi: 72, file: "/tmp/a.png", drawing },
    instanceToCopy: { xml: "<a/>", view, imageStart: "/tmp/copy" },
    runToCopy: { number: 3, instances: [{ link: "XML: a", xml: "<a/>", variables: trace }] }
};

const pageMessages = {
    ready: {},
    measuredTexts: textMeasures,
    pngPixels: { id: 1, pane: 0, scale: 1, dpi: 72, file: "/tmp/a.png", pixels: "AAAA" },
    vizAction: { id: 1, action: "mode", mode: "sequence" },
    viewerEvent: { id: 1, pane: 0, kind: "drag", x: 1, y: 2, viewportWidth: 3, viewportHeight: 4 },
    closeGraph: { id: 1 },
    themeMenu: { id: 1, item: "magic", themeFile: "", changedStates: 0 },
    fileMenu: { id: 1, item: "closeAll" },
    exportDialog: { id: 1, pane: 0 },
    exportImage: { id: 1, pane: 0, kind: "pdf", dpi: 72 },
    modernTheme: { on: true },
    openStepSource: { id: 1 },
    copyInstance: { id: 1 },
    copyRun: { number: 2 },
    copyRunText: { text: "hi" },
    openResult: { link: "XML: a" },
    stopRun: {},
    showProblems: {},
    clearResults: {},
    createViewFile: { id: 1 },
    changeViewFile: { id: 1, sentence: "Light contains Desk" },
    saveImages: { id: 1, imageStart: "/tmp/copy", images: ["data:image/png;base64,AA"] },
    copyFailed: { id: 1, reason: "The clipboard refused the write." }
};

test("accepts every message that the extension sends", () => {
    for (const [method, data] of Object.entries(hostMessages)) {
        const result = parseHostToWebviewMessage({ method, data });
        assert.strictEqual(result.ok, true, method + ": " + JSON.stringify(result));
    }
});

test("accepts every message that the page sends", () => {
    for (const [method, data] of Object.entries(pageMessages)) {
        const result = parseWebviewToHostMessage({ method, data });
        assert.strictEqual(result.ok, true, method + ": " + JSON.stringify(result));
    }
});

test("accepts a view whose panes are an error or a drawing without a trace", () => {
    assert.strictEqual(parseHostToWebviewMessage({ method: "showViz", data: { ...view, panes: [{ error: "no graph" }], variables: null, trace: null } }).ok, true);
    assert.strictEqual(parseHostToWebviewMessage({ method: "showViz", data: { ...view, panes: [] } }).ok, true);
    assert.strictEqual(parseHostToWebviewMessage({ method: "instanceToCopy", data: { error: "no file" } }).ok, true);
});

test("rejects a message that is not an object or has no method", () => {
    assert.match(parseWebviewToHostMessage("openResult").error, /must be an object/);
    assert.match(parseWebviewToHostMessage(null).error, /must be an object/);
    assert.match(parseWebviewToHostMessage({ data: {} }).error, /method must be a string/);
    assert.match(parseWebviewToHostMessage({ method: 3, data: {} }).error, /method must be a string/);
    assert.match(parseHostToWebviewMessage([1, 2]).error, /must be an object/);
});

test("rejects a method that the receiver does not know", () => {
    const result = parseWebviewToHostMessage({ method: "openTheSky", data: {} });
    assert.strictEqual(result.ok, false);
    assert.match(result.error, /unknown webview method "openTheSky"/);
    assert.match(parseHostToWebviewMessage({ method: "fly", data: {} }).error, /unknown host method "fly"/);
});

test("rejects a page message whose data has the wrong shape", () => {
    assert.match(parseWebviewToHostMessage({ method: "openResult", data: {} }).error, /link must be a string/);
    assert.match(parseWebviewToHostMessage({ method: "openResult", data: { link: 4 } }).error, /link must be a string/);
    assert.match(parseWebviewToHostMessage({ method: "openResult", data: "a" }).error, /data must be an object/);
    assert.match(parseWebviewToHostMessage({ method: "copyRun", data: {} }).error, /number must be a finite number/);
    assert.match(parseWebviewToHostMessage({ method: "saveImages", data: { id: 1, imageStart: "/tmp", images: [1] } }).error,
        /images must be an array of strings/);
    assert.match(parseWebviewToHostMessage({ method: "copyFailed", data: { id: 1 } }).error, /reason must be a string/);
    assert.match(parseWebviewToHostMessage({ method: "pngPixels", data: { id: 1 } }).error, /pane must be a finite number/);
    assert.match(parseWebviewToHostMessage({ method: "measuredTexts", data: {} }).error, /id must be a finite number/);
});

test("rejects an extension message whose data has the wrong shape", () => {
    assert.match(parseHostToWebviewMessage({ method: "showViz", data: { ...view, mode: "cloud" } }).error, /mode must be a view mode/);
    assert.match(parseHostToWebviewMessage({ method: "showViz", data: { ...view, id: "1" } }).error, /id must be a finite number/);
    assert.match(parseHostToWebviewMessage({ method: "showViz", data: { ...view, panes: [{}] } }).error, /panes: width must be a finite number/);
    assert.match(parseHostToWebviewMessage({ method: "showViz", data: { ...view, panes: [{ width: 1, height: 2, commands: [] }] } }).error,
        /panes: commands must not be empty/);
    assert.match(parseHostToWebviewMessage({ method: "showViz", data: { ...view, variables: { states: [] } } }).error, /predicates must be an array/);
    assert.match(parseHostToWebviewMessage({ method: "showViz", data: { ...view, trace: { height: 1 } } }).error, /commands must be an array/);
    assert.match(parseHostToWebviewMessage({ method: "showGraph", data: { id: 1, pane: 0, width: 1, height: 2, commands: [["ok"], 3] } }).error,
        /each command must be an array that names a call/);
    assert.match(parseHostToWebviewMessage({ method: "renderPng", data: { id: 1, pane: 0, scale: 1, dpi: 72, file: "/tmp/a.png", drawing: { width: 1, height: 2, commands: [] } } }).error,
        /commands must not be empty/);
    assert.match(parseHostToWebviewMessage({ method: "exportDialog", data: { id: 1, pane: 0 } }).error, /pixelWidth must be a finite number/);
    assert.match(parseHostToWebviewMessage({ method: "runs", data: { runs: [{ number: 1 }] } }).error, /runs: running must be a boolean/);
    assert.match(parseHostToWebviewMessage({ method: "runs", data: { runs: [{ ...run, commands: [{ title: "x" }] }] } }).error,
        /commands: outcome must be a string/);
    assert.match(parseHostToWebviewMessage({ method: "runToCopy", data: { number: 2, instances: [{}] } }).error, /instances: link must be a string/);
});

test("checks the kinds of a viewer event", () => {
    assert.strictEqual(parseWebviewToHostMessage({ method: "viewerEvent", data: { ...pageMessages.viewerEvent, kind: "wiggle" } }).ok, false);
    assert.match(parseWebviewToHostMessage({ method: "viewerEvent", data: { ...pageMessages.viewerEvent, kind: "wiggle" } }).error, /kind is not a viewer event/);
    assert.strictEqual(parseWebviewToHostMessage({ method: "viewerEvent", data: { ...pageMessages.viewerEvent, kind: "zoomIn" } }).ok, true);
});

test("checks the items of the file and theme menus", () => {
    assert.match(parseWebviewToHostMessage({ method: "fileMenu", data: { id: 1, item: "save" } }).error, /item is not a file menu item/);
    assert.match(parseWebviewToHostMessage({ method: "themeMenu", data: { id: 1, item: "open", themeFile: "", changedStates: 0 } }).error, /item is not a theme menu item/);
});

test("checks the two forms of a change of a view file", () => {
    assert.strictEqual(parseWebviewToHostMessage({ method: "changeViewFile", data: { id: 1, part: "Light", whole: "Desk" } }).ok, true);
    assert.match(parseWebviewToHostMessage({ method: "changeViewFile", data: { id: 1 } }).error, /a sentence or a part and a whole/);
});

test("checks the two kinds of an image choice", () => {
    assert.strictEqual(parseWebviewToHostMessage({ method: "exportImage", data: { id: 1, pane: 0, kind: "png", dpi: 72, scale: 2 } }).ok, true);
    assert.match(parseWebviewToHostMessage({ method: "exportImage", data: { id: 1, pane: 0, kind: "png", dpi: 72 } }).error, /scale must be a finite number/);
    assert.match(parseWebviewToHostMessage({ method: "exportImage", data: { id: 1, pane: 0, kind: "gif", dpi: 72 } }).error, /kind must be "png" or "pdf"/);
});

test("checks an action of the user", () => {
    assert.strictEqual(parseWebviewToHostMessage({ method: "vizAction", data: { id: 1, action: "showState", state: 3 } }).ok, true);
    assert.match(parseWebviewToHostMessage({ method: "vizAction", data: { id: 1, action: "" } }).error, /action must not be empty/);
    assert.match(parseWebviewToHostMessage({ method: "vizAction", data: { id: 1, action: "mode" } }).error, /mode must be a string/);
});

test("adds the id of the shown instance to a message about it", () => {
    assert.deepStrictEqual(instanceMessage("openStepSource", 3, {}), { method: "openStepSource", data: { id: 3 } });
    assert.deepStrictEqual(instanceMessage("fileMenu", 4, { item: "open" }), { method: "fileMenu", data: { item: "open", id: 4 } });
});
