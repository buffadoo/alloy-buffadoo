import { elementById } from "./Elements";
import { isModern } from "./Look";
import type { ShownInstance } from "./ShownInstance";
import type { TypePanel } from "./View";
import { withoutModulePaths } from "./ModelNames";

/** The atom choices of VizGraphPanel: "<<", the atoms, and ">>". */
export class TypePanels {
    private readonly container = elementById("nav");

    constructor(private readonly instance: ShownInstance) {}

    show(panels: TypePanel[]): void {
        this.container.replaceChildren(...panels.map(panel => this.panelOf(panel)));
    }

    private panelOf({ type, items, selected, left, right }: TypePanel): HTMLElement {
        const div = document.createElement("div"), select = document.createElement("select");
        div.className = "type";
        items.forEach((item, i) => {
            const option = document.createElement("option");
            option.textContent = isModern() ? withoutModulePaths(item) : item;
            option.title = item;
            option.selected = i === selected;
            select.appendChild(option);
        });
        select.addEventListener("change", () => this.instance.sendAction({ action: "selectAtom", type, index: select.selectedIndex }));
        div.append(this.atomButton("<<", left, "atomLeft", type), select, this.atomButton(">>", right, "atomRight", type));
        return div;
    }

    private atomButton(text: string, isEnabled: boolean, action: string, type: string): HTMLButtonElement {
        const button = document.createElement("button");
        button.textContent = text;
        button.disabled = !isEnabled;
        button.addEventListener("click", () => this.instance.sendAction({ action, type }));
        return button;
    }
}
