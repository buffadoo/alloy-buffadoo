// Runs the tests alloy.js, tla.js and java.js, each in its own window of the installed VS Code, with
// its own settings and without other extensions:
//   node test/editor/start.js [alloy|tla|java] [--extension <folder>] [--port <port for the developer tools>]
// The extension is the one in this folder, or the unpacked one in another folder.
// The java test needs the jar of Java Alloy: the path of the setting ALLOY_JAR, or the one of a
// standard checkout of the Alloy repository. Without the jar, or without VS Code, that test is skipped.
const { spawn } = require("child_process");
const fs = require("fs"), os = require("os"), path = require("path");
const { parseArgs } = require("util");

const { values, positionals } = parseArgs({ allowPositionals: true, options: { extension: { type: "string" }, port: { type: "string" } } });
const program = process.env.VSCODE_PROGRAM || "/Applications/Visual Studio Code.app/Contents/MacOS/Code";
const source = path.join(__dirname, "../.."), extension = path.resolve(values.extension ?? source);
const jar = process.env.ALLOY_JAR
    || "/Users/dirk-janswagerman/Projects/org.alloytools.alloy/org.alloytools.alloy.dist/target/org.alloytools.alloy.dist.jar";
const settings = { "chat.disableAIFeatures": true, "telemetry.telemetryLevel": "off", "extensions.autoUpdate": false,
    "git.enabled": false, "workbench.secondarySideBar.defaultVisibility": "hidden", "editor.minimap.enabled": false, "typescript.disableAutomaticTypeAcquisition": true,
    ...(fs.existsSync(jar) ? { "vet.javaAlloyJar": jar } : {}),
};

/** The reason that the test cannot run, or undefined. */
function skipReason(name) {
    if (!fs.existsSync(program))
        return `VS Code is not at ${program}. Set VSCODE_PROGRAM to its program.`;
    if (name === "java" && process.platform === "win32")
        return "the java test reads the running Java processes with pgrep, which needs macOS or Linux.";
    if (name === "java" && !fs.existsSync(jar))
        return `Java Alloy is not at ${jar}. Set ALLOY_JAR to its jar.`;
    return undefined;
}

/** A folder with the models and the settings of one test. */
function testFolder(name) {
    const folder = fs.mkdtempSync(path.join(fs.realpathSync(os.tmpdir()), "alloy-"));
    fs.cpSync(path.join(__dirname, "../models"), path.join(folder, "models"), { recursive: true });
    for (const model of ["kitchen.als", "Lamp.tla", "Lamp.cfg"])
        fs.copyFileSync(path.join(source, "examples", model), path.join(folder, "models", model));
    fs.mkdirSync(path.join(folder, "user/User"), { recursive: true });
    // The java test uses the language server and the visualizer of the jar instead of the C++ program.
    fs.writeFileSync(path.join(folder, "user/User/settings.json"),
        JSON.stringify(name === "java" ? { ...settings, "vet.useJavaLanguageServer": true } : settings));
    return folder;
}

/** The report of a test that does not run, which is a pass with the reason. */
function skipped(name, reason) {
    process.stdout.write(`${name}: skipped, because ${reason}\n`);
    return Promise.resolve(true);
}

/** Whether the test passes. */
function runTest(name) {
    const reason = skipReason(name);
    if (reason)
        return skipped(name, reason);
    const folder = testFolder(name), report = path.join(folder, "report.txt");
    const environment = { ...process.env, ALLOY_TEST_MODELS: path.join(folder, "models"), ALLOY_TEST_REPORT: report };
    // The jar of Java Alloy starts slowly, so the java test waits longer unless the caller says otherwise.
    if (name === "java") {
        environment.ALLOY_TEST_UNTIL ||= "20000";
        environment.ALLOY_TEST_TIMEOUT ||= "120000";
    }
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

Promise.all((positionals.length ? positionals : ["alloy", "tla", "java"]).map(runTest))
    .then(results => process.exit(results.every(Boolean) ? 0 : 1));
