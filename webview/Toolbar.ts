import { element, elementById } from "./Elements";
import type { ProjectionMenus } from "./ProjectionMenus";
import type { ShownInstance } from "./ShownInstance";
import { toolbarButtons } from "./ToolbarButtons";
import { imageOf } from "./ToolbarImages";
import type { ActionItem, Projection } from "./View";

/** The toolbar of VizGUI, with the buttons that the server shows. */
export class Toolbar {
    private static readonly themeItems: { [name: string]: string | undefined } =
        { magicLayout: "magic", loadTheme: "load", saveTheme: "save", saveThemeAs: "saveAs", resetTheme: "reset" };
    private readonly toolbar = elementById("toolbar");

    constructor(private readonly instance: ShownInstance, private readonly projectionMenus: ProjectionMenus) {}

    show(buttons: ActionItem[], projection: Projection): void {
        this.toolbar.replaceChildren(...buttons.filter(b => b.visible).flatMap(b => {
            const { inside, changesOnly } = projection, isLimited = b.name === "projection" && changesOnly;
            const button = this.buttonOf(b, b.text + (isLimited ? ", only what changed" : ""));
            if (b.name === "tree")
                return [button, element("div", "divider")];
            if (b.name !== "projection")
                return [button];
            button.id = "projection";
            return [button, ...(inside && inside.length > 0 ? [this.projectionMenus.insideButton(inside, "Draw inside")] : [])];
        }));
    }

    // Does what the button with the name does.
    click(name: string, button: HTMLElement): void {
        const themeItem = Toolbar.themeItems[name];
        if (["viz", "txt", "table", "tree", "sequence"].includes(name))
            this.instance.sendAction({ action: "mode", mode: name });
        else if (name === "projection")
            this.projectionMenus.openProjection(button);
        else if (themeItem)
            this.instance.chooseThemeItem(themeItem);
        else
            this.instance.sendAction({ action: name });
    }

    private buttonOf({ name, enabled }: ActionItem, text: string): HTMLButtonElement {
        const button = document.createElement("button"), look = toolbarButtons[name];
        button.disabled = !enabled;
        button.append(...(look ? [imageOf(look.image)] : []), text);
        if (look)
            button.title = look.tooltip;
        button.addEventListener("click", () => this.click(name, button));
        return button;
    }
}
