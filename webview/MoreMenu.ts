import { elementById } from "./Elements";
import { menuItem, openMenuBelow } from "./Menus";
import type { ShownInstance } from "./ShownInstance";

function heading(text: string): HTMLElement {
    const div = document.createElement("div");
    div.className = "heading disabled";
    div.textContent = text;
    return div;
}

// An item that does what an item of the menus of the menu bar does.
function copiedItem(item: HTMLElement): HTMLElement {
    const copy = menuItem("", () => item.click());
    copy.append(...item.cloneNode(true).childNodes);
    copy.classList.toggle("disabled", item.classList.contains("disabled"));
    return copy;
}

function itemsOf(menuId: string): HTMLElement[] {
    return [...elementById(menuId).children] as HTMLElement[];
}

/** The menu of the modern look with the items of all menus of the menu bar. */
export class MoreMenu {
    constructor(private readonly instance: ShownInstance, private readonly copyImage: () => void) {}

    openBelow(button: HTMLElement): void {
        const exports = itemsOf("exportMenu").map(item => {
            const copy = copiedItem(item);
            copy.textContent = "Export to " + item.textContent;
            return copy;
        });
        const windows = itemsOf("windowMenu").map(copiedItem);
        openMenuBelow(elementById("moreMenu"), button, [
            heading("File"), ...itemsOf("fileMenu").filter(item => item.id !== "exportToItem").map(copiedItem), ...exports,
            heading("Instance"), menuItem("Copy Image of the Graphs", () => this.copyImage()), ...itemsOf("instanceMenu").map(copiedItem),
            heading("Theme"), menuItem("Magic Layout...", () => this.instance.chooseThemeItem("magic")), ...itemsOf("themeMenu").map(copiedItem),
            ...(windows.length > 0 ? [heading("Open instances"), ...windows] : [])]);
    }
}
