import { elementById } from "./Elements";
import type { ShownInstance } from "./ShownInstance";
import { labelNodes } from "./SwingLabel";
import { controlElement } from "./ThemeControls";
import type { ThemePanelContent } from "./View";

/**
 * The tree and the options of Java's VizCustomizationPanel, as the server
 * describes them: the tree, with the rows indented by their depth,
 * and the options of the selected row.
 */
export class ThemePanel {
    private readonly panel = elementById("themePanel");
    private readonly tree = elementById("themeTree");
    private readonly options = elementById("themeOptions");

    constructor(private readonly instance: ShownInstance) {}

    show(content: ThemePanelContent | null): void {
        this.panel.style.display = content ? "flex" : "none";
        if (!content)
            return;
        const scroll = this.tree.scrollTop;
        this.tree.replaceChildren(...content.rows.map((row, i) => this.treeRow(row, i, i === content.selected)));
        this.tree.scrollTop = scroll;
        this.options.replaceChildren(...content.options.map((controls, row) => {
            const div = document.createElement("div");
            div.className = "row";
            div.append(...controls.map((control, index) => controlElement(control,
                (action, choice) => this.instance.sendAction({ action, ...choice, row, index }))));
            return div;
        }));
    }

    private treeRow({ depth, text }: ThemePanelContent["rows"][0], place: number, isSelected: boolean): HTMLElement {
        const div = document.createElement("div");
        div.style.paddingLeft = (4 + 16 * (depth - 2)) + "px";
        div.append(...labelNodes(text));
        if (isSelected)
            div.className = "selected";
        else
            div.addEventListener("click", () => this.instance.sendAction({ action: "themeRow", row: place }));
        return div;
    }
}
