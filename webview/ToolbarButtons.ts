import type { ImageName } from "./ToolbarImages";

/** The image and the tool tip of each button of the toolbar of VizGUI. */
export const toolbarButtons: { [name: string]: { image: ImageName, tooltip: string } | undefined } = {
    viz: { image: "24_graph", tooltip: "Show Visualization" },
    txt: { image: "24_plaintext", tooltip: "Show the textual output for the Graph" },
    table: { image: "24_plaintext", tooltip: "Show the table output for the Graph" },
    tree: { image: "24_texttree", tooltip: "Show Tree" },
    sequence: { image: "24_graph", tooltip: "Show each step as arrows between the atoms and variables" },
    closeTheme: { image: "24_settings_close2", tooltip: "Close the theme customization panel" },
    applyTheme: { image: "24_settings_apply2", tooltip: "Apply the changes to the current theme" },
    openTheme: { image: "24_settings", tooltip: "Open the theme customization panel" },
    magicLayout: { image: "24_settings_apply2", tooltip: "Automatic theme customization (will reset current theme)" },
    openEvaluator: { image: "24_settings", tooltip: "Open the evaluator" },
    closeEvaluator: { image: "24_settings_close2", tooltip: "Close the evaluator" },
    next: { image: "24_history", tooltip: "Show a new solution" },
    config: { image: "24_history", tooltip: "Show a new configuration" },
    path: { image: "24_history", tooltip: "Show a new trace" },
    init: { image: "24_history", tooltip: "Show a new initial state" },
    fork: { image: "24_history", tooltip: "Show a new fork" },
    navLeft: { image: "24_history", tooltip: "Show the previous state" },
    navRight: { image: "24_history", tooltip: "Show the next state" },
    loadTheme: { image: "24_open", tooltip: "Load the theme customization from a theme file" },
    saveTheme: { image: "24_save", tooltip: "Save the current theme customization" },
    saveThemeAs: { image: "24_save", tooltip: "Save the current theme customization as a new theme file" },
    resetTheme: { image: "24_settings_close2", tooltip: "Reset the theme customization" }
};
