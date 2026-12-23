import { elementById } from "./Elements";
import { isModern } from "./Look";
import { checkMark, menuItem } from "./Menus";
import type { ShownInstance } from "./ShownInstance";
import { imageOf } from "./ToolbarImages";
import type { WindowItem } from "./View";

/** The Window menu of VizGUI: the instances that are loaded, with a mark at the one that is shown. */
export class WindowMenu {
    private readonly menu = elementById("windowMenu");

    constructor(private readonly instance: ShownInstance) {}

    show(items: WindowItem[]): void {
        this.menu.replaceChildren(...items.map(({ file, text, on }) => {
            const row = menuItem("", () => this.instance.sendAction({ action: "loadInstance", file }));
            row.append(isModern() ? checkMark(on) : imageOf(on ? "menu1" : "menu0"), text);
            return row;
        }));
    }
}
