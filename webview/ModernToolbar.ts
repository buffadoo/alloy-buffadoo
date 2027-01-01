import { element, elementById, textButton, textSpan } from "./Elements";
import { menuItem, openMenuBelow } from "./Menus";
import { MoreMenu } from "./MoreMenu";
import type { ProjectionMenus } from "./ProjectionMenus";
import type { ShownInstance } from "./ShownInstance";
import type { Toolbar } from "./Toolbar";
import { toolbarButtons } from "./ToolbarButtons";
import { isEndOfTrace, lastStateOf, stepCount } from "./TraceSteps";
import type { ActionItem, Trace, View, ViewMode } from "./View";
import { withoutModulePaths } from "./ModelNames";

const viewNames: { [mode: string]: string } = { viz: "Graph", table: "Table", tree: "Tree", txt: "Text", sequence: "Sequence" };
const newNames = ["path", "next", "config", "init", "fork"];
// The buttons that the modern look has in the menu "\u22ef" or as the steps.
const namesInMenu = ["magicLayout", "loadTheme", "saveTheme", "saveThemeAs", "resetTheme"], namesOfSteps = ["navLeft", "navRight"];
const otherNames: { [name: string]: string | undefined } = { closeTheme: "Close theme", applyTheme: "Apply theme" };

function sentenceCase(text: string): string {
    return text.charAt(0) + text.slice(1).toLowerCase();
}

// The toolbar of the server is that of Java's Alloy, which does not have this view.
function sequenceButton(mode: ViewMode): ActionItem {
    return { name: "sequence", text: "Sequence", visible: true, enabled: mode !== "sequence" };
}

/** The toolbar of the modern look: the views, the steps of a trace, and the other buttons. */
export class ModernToolbar {
    private readonly toolbar = elementById("toolbar");
    private readonly moreMenu: MoreMenu;

    constructor(private readonly instance: ShownInstance, private readonly javaToolbar: Toolbar,
                private readonly projectionMenus: ProjectionMenus, private readonly copyInstance: () => void, private readonly copyImage: () => void) {
        this.moreMenu = new MoreMenu(instance);
    }

    show(view: View): void {
        const { variables: trace, mode } = view, visible = [...view.toolbar.filter(b => b.visible), ...(trace ? [sequenceButton(mode)] : [])];
        const named = (names: string[]) => names.flatMap(name => visible.find(b => b.name === name) ?? []);
        const views = named(Object.keys(viewNames)).map(b => {
            const button = this.buttonOf(b, viewNames[b.name]);
            button.classList.toggle("on", mode === b.name);
            return button;
        });
        const placedNames = [...Object.keys(viewNames), ...newNames, ...namesInMenu, ...(trace ? namesOfSteps : [])];
        const others = visible.filter(b => !placedNames.includes(b.name));
        this.toolbar.replaceChildren(
            ...(views.length > 0 ? [element("div", "views", ...views)] : []),
            ...(trace ? this.stepButtons(trace) : []), textSpan("", "space"),
            ...(mode === "table" ? this.changesButton(view) : []), ...this.copyButtons(),
            ...(mode === "sequence" && trace && !trace.isTla ? this.insideButtons(view) : []),
            ...others.flatMap(b => b.name === "projection" ? this.projectionButtons(b, view) :
                [this.buttonOf(b, otherNames[b.name] ?? sentenceCase(b.text))]),
            element("div", "last", ...this.newButtons(named(newNames)), textButton("\u22ef", "More", button => this.moreMenu.openBelow(button))));
    }

    private buttonOf({ name, enabled }: ActionItem, text: string): HTMLButtonElement {
        const button = textButton(text, toolbarButtons[name]?.tooltip ?? "", () => this.javaToolbar.click(name, button));
        button.disabled = !enabled;
        return button;
    }

    private stepButtons(trace: Trace): HTMLElement[] {
        const { before } = trace;
        const previous = textButton("\u2039", "Previous step (\u2190)", () => this.instance.showStep(before - 1));
        const next = textButton("\u203a", "Next step (\u2192)", () => this.instance.showStep(before + 1));
        previous.disabled = before <= 0;
        next.disabled = before >= lastStateOf(trace);
        const text = isEndOfTrace(trace, before) ? "End" :
            "Step " + (before + 1) + " of " + stepCount(trace);
        return [previous, textSpan(text, "step"), next];
    }

    // The button for a new trace or instance, with the other kinds in a menu.
    private newButtons(buttons: ActionItem[]): HTMLElement[] {
        if (buttons.length === 0)
            return [];
        const parts = [this.buttonOf(buttons[0], sentenceCase(buttons[0].text))];
        if (buttons.length > 1)
            parts.push(textButton("\u25be", "Other new instances", button => openMenuBelow(elementById("newMenu"), button,
                buttons.map(({ name, text, enabled }) => {
                    const item = menuItem(sentenceCase(text), () => { if (enabled) this.javaToolbar.click(name, button); });
                    item.classList.toggle("disabled", !enabled);
                    return item;
                }))));
        return [element("div", "new", ...parts)];
    }

    private copyButtons(): HTMLElement[] {
        const button = textButton("Copy", "Copy the command, all states and the graphs of this instance", () => this.copyInstance());
        button.id = "copyInstance";
        const imageButton = textButton("Copy image", "Copy only a picture of the graphs", () => this.copyImage());
        imageButton.id = "copyImage";
        return [button, imageButton];
    }

    // An instance without a trace has no changes.
    private changesButton({ projection: { changesOnly } }: View): HTMLElement[] {
        return typeof changesOnly !== "boolean" ? [] : [textButton("Only what changed", "Hide what is the same before and after the step",
            () => this.instance.sendAction({ action: "changesOnly", on: !changesOnly }), changesOnly ? "chip on" : "chip")];
    }

    private projectionButtons(b: ActionItem, view: View): HTMLElement[] {
        const projection = this.buttonOf(b, withoutModulePaths(b.text.replace(": none", "")));
        projection.id = "projection";
        return [...this.changesButton(view), ...this.insideButtons(view), projection];
    }

    private insideButtons({ projection: { inside } }: View): HTMLElement[] {
        if (!inside || inside.length === 0)
            return [];
        const button = this.projectionMenus.insideButton(inside, "Inside");
        button.className = inside.some(item => item.on) ? "chip on" : "chip";
        return [button];
    }
}
