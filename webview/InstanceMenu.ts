import { elementById, targetOf, textSpan } from "./Elements";
import { hideMenus } from "./Menus";
import type { ShownInstance } from "./ShownInstance";
import type { ActionItem } from "./View";

/**
 * The Instance menu of VizGUI, with the items that the server shows,
 * and their keys: Ctrl (Cmd on macOS) with N, C, T, I, F, Left and
 * Right.
 */
export class InstanceMenu {
    private static readonly keys: { [name: string]: string } =
        { next: "n", config: "c", path: "t", init: "i", fork: "f", navLeft: "ArrowLeft", navRight: "ArrowRight" };
    private readonly menu = elementById("instanceMenu");
    private items: ActionItem[] = [];

    constructor(private readonly instance: ShownInstance) {
        window.addEventListener("keydown", ev => {
            const hasItem = (ev.ctrlKey || ev.metaKey) && !ev.altKey && !ev.shiftKey && !["INPUT", "TEXTAREA"].includes(targetOf(ev).tagName);
            const item = hasItem ? this.itemOfKey(ev.key.length === 1 ? ev.key.toLowerCase() : ev.key) : undefined;
            if (!item)
                return;
            ev.preventDefault();
            this.choose(item);
        });
    }

    show(items: ActionItem[]): void {
        this.items = items.filter(item => item.visible);
        this.menu.replaceChildren(...this.items.map(item => this.rowOf(item)));
    }

    private itemOfKey(key: string): ActionItem | undefined {
        return this.items.find(item => item.enabled && InstanceMenu.keys[item.name] === key);
    }

    private rowOf(item: ActionItem): HTMLElement {
        const row = document.createElement("div");
        row.append(item.text, textSpan(this.keyText(InstanceMenu.keys[item.name]), "key"));
        if (item.enabled)
            row.addEventListener("click", () => this.choose(item));
        else
            row.className = "disabled";
        return row;
    }

    // A key as macOS or the other systems write it.
    private keyText(key: string): string {
        const names: { [key: string]: string | undefined } = { ArrowLeft: "\u2190", ArrowRight: "\u2192" };
        return (navigator.platform.startsWith("Mac") ? "\u2318" : "Ctrl+") + (names[key] ?? key.toUpperCase());
    }

    private choose({ name }: ActionItem): void {
        hideMenus();
        this.instance.sendAction({ action: name });
    }
}
