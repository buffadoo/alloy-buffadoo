// The names of a model as the page shows them.

// The text without the paths of modules before its names, as "Full" for
// "light/battery/Full". Text in quotes stays.
export function withoutModulePaths(text: string): string {
    return text.replace(/"[^"]*"|(?:[\p{L}_$][\p{L}\p{N}_$'\u2019]*\/)+(?=[\p{L}_$])/gu, part => part.startsWith('"') ? part : "");
}

// The names that the table of a step can have for an atom: "Light0" for
// "lamp/Light$0" and, when it is the only one, "Light".
export function tableNames(atom: string): string[] {
    const name = atom.slice(atom.lastIndexOf("/") + 1);
    return [name.replace("$", ""), name.replace(/\$\d+$/, "")];
}
