// Runs scenario.js in a separate window of the installed VS Code, with its own
// settings and without other extensions:
//   node test/editor/start.js [port for the developer tools]
const { spawn } = require("child_process");
const fs = require("fs"), os = require("os"), path = require("path");

const program = process.env.VSCODE_PROGRAM || "/Applications/Visual Studio Code.app/Contents/MacOS/Code";
const extension = path.join(__dirname, "../.."), folder = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "alloy-"));
fs.cpSync(path.join(__dirname, "../models"), path.join(folder, "models"), { recursive: true });
for (const name of ["kitchen.als", "Lamp.tla", "Lamp.cfg"])
    fs.copyFileSync(path.join(extension, "examples", name), path.join(folder, "models", name));
const settings = { "chat.disableAIFeatures": true, "telemetry.telemetryLevel": "off", "extensions.autoUpdate": false,
    "git.enabled": false, "workbench.secondarySideBar.defaultVisibility": "hidden", "editor.minimap.enabled": false, "typescript.disableAutomaticTypeAcquisition": true,
};
fs.mkdirSync(path.join(folder, "user/User"), { recursive: true });
fs.writeFileSync(path.join(folder, "user/User/settings.json"), JSON.stringify(settings));
console.log("folder: " + folder);
const report = path.join(folder, "report.txt");
const environment = { ...process.env, ALLOY_TEST_MODELS: path.join(folder, "models"), ALLOY_TEST_REPORT: report };
for (const name of Object.keys(environment))
    if (name.startsWith("VSCODE_") || name === "ELECTRON_RUN_AS_NODE")
        delete environment[name];
const window = spawn(program, [`--user-data-dir=${folder}/user`, `--extensions-dir=${folder}/extensions`,
    `--extensionDevelopmentPath=${extension}`, `--extensionTestsPath=${path.join(__dirname, "scenario.js")}`,
    "--disable-workspace-trust", "--skip-welcome", "--skip-release-notes", "--disable-gpu", "--disable-updates",
    "--disable-renderer-backgrounding", "--disable-background-timer-throttling", "--disable-backgrounding-occluded-windows",
    ...(process.argv[2] ? [`--remote-debugging-port=${process.argv[2]}`] : []), path.join(folder, "models")],
    { env: environment, stdio: "ignore" });
// On a busy machine VS Code can stay open after the scenario, so it gets ten seconds to close.
const hasEnded = () => fs.existsSync(report) && /^(passed|failed)/m.test(fs.readFileSync(report, "utf8"));
const waiting = setInterval(() => {
    if (!hasEnded())
        return;
    clearInterval(waiting);
    setTimeout(() => window.kill("SIGKILL"), 10000).unref();
}, 500);
window.on("exit", () => {
    clearInterval(waiting);
    const text = fs.existsSync(report) ? fs.readFileSync(report, "utf8") : "The scenario did not start.\n";
    process.stdout.write(text);
    process.exit(/^passed /m.test(text) ? 0 : 1);
});
