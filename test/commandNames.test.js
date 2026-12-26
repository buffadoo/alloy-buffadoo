const test = require("node:test"), assert = require("node:assert");
const { commands, keybindings, menus } = require("../package.json").contributes;

const conditions = new Map(menus.commandPalette.map(({ command, when }) => [command, when]));
const languageOf = { "Alloy": /alloy/, "TLA+": /tlaplus/ };

test("each command has its language as prefix", () => {
    for (const { command, category } of commands)
        assert.strictEqual(category, command.startsWith("vet.tla.") ? "TLA+" : "Alloy", command);
});

test("the Command Palette shows a command only for its own language", () => {
    for (const { command, category } of commands)
        for (const [language, pattern] of Object.entries(languageOf))
            assert.strictEqual(pattern.test(conditions.get(command)), language === category, command);
});

test("Open Model in Java Alloy is only for an Alloy file and needs a jar", () => {
    assert.strictEqual(conditions.get("vet.openModelInJavaAlloy"), "editorLangId == alloy && config.vet.javaAlloyJar");
});

test("the keys and the menus name existing commands", () => {
    const names = new Set(commands.map(({ command }) => command));
    for (const { command } of [...keybindings, ...Object.values(menus).flat()])
        assert.ok(names.has(command), command);
});
