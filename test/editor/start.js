// Runs the tests alloy.js and tla.js, each in its own window of the installed VS Code, with its own
// settings and without other extensions:
//   node test/editor/start.js [alloy|tla] [--extension <folder>] [--port <port for the developer tools>]
// The extension is the one in this folder, or the unpacked one in another folder.
const { spawn } = require("child_process");
const fs = require("fs"), os = require("os"), path = require("path");
const { parseArgs } = require("util");

const { values, positionals } = parseArgs({ allowPositionals: true, options: { extension: { type: "string" }, port: { type: "string" } } });
const program = process.env.VSCODE_PROGRAM || "/Applications/Visual Studio Code.app/Contents/MacOS/Code";
const source = path.join(__dirname, "../.."), extension = path.resolve(values.extension ?? source);
const settings = { "chat.disableAIFeatures": true, "telemetry.telemetryLevel": "off", "extensions.autoUpdate": false,
    "git.enabled": false, "workbench.secondarySideBar.defaultVisibility": "hidden", "editor.minimap.enabled": false, "typescript.disableAutomaticTypeAcquisition": true,
};

/** A folder with the models and the settings of one test. */
function testFolder() {
    const folder = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "alloy-"));
    fs.cpSync(path.join(__dirname, "../models"), path.join(folder, "models"), { recursive: true });
    for (const name of ["kitchen.als", "Lamp.tla", "Lamp.cfg"])
        fs.copyFileSync(path.join(source, "examples", name), path.join(folder, "models", name));
    fs.mkdirSync(path.join(folder, "user/User"), { recursive: true });
    fs.writeFileSync(path.join(folder, "user/User/settings.json"), JSON.stringify(settings));
    return folder;
}

/** Whether the test passes. */
function runTest(name) {
    const folder = testFolder(), report = path.join(folder, "report.txt");
    const environment = { ...process.env, ALLOY_TEST_MODELS: path.join(folder, "models"), ALLOY_TEST_REPORT: report };
    for (const variable of Object.keys(environment))
        if (variable.startsWith("VSCODE_") || variable === "ELECTRON_RUN_AS_NODE")
            delete environment[variable];
    const window = spawn(program, [`--user-data-dir=${folder}/user`, `--extensions-dir=${folder}/extensions`,
        `--extensionDevelopmentPath=${extension}`, `--extensionTestsPath=${path.join(__dirname, name + ".js")}`,
        "--disable-workspace-trust", "--skip-welcome", "--skip-release-notes", "--disable-gpu", "--disable-updates",
        "--disable-renderer-backgrounding", "--disable-background-timer-throttling", "--disable-backgrounding-occluded-windows",
        ...(values.port ? [`--remote-debugging-port=${values.port}`] : []), path.join(folder, "models")],
        { env: environment, stdio: "ignore" });
    // On a busy machine VS Code can stay open after the scenario, so it gets ten seconds to close.
    const hasEnded = () => fs.existsSync(report) && /^(passed|failed)/m.test(fs.readFileSync(report, "utf8"));
    const waiting = setInterval(() => {
        if (!hasEnded())
            return;
        clearInterval(waiting);
        setTimeout(() => window.kill("SIGKILL"), 10000).unref();
    }, 500);
    return new Promise(resolve => window.on("exit", () => {
        clearInterval(waiting);
        const text = fs.existsSync(report) ? fs.readFileSync(report, "utf8") : "The scenario did not start.\n";
        process.stdout.write(`${name}, in ${folder}\n${text}`);
        resolve(/^passed /m.test(text));
    }));
}

Promise.all((positionals.length ? positionals : ["alloy", "tla"]).map(runTest))
    .then(results => process.exit(results.every(Boolean) ? 0 : 1));
