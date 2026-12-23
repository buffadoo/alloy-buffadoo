import { elementById, targetOf } from "./Elements";
import { hideMenus, isOpen, showMenu } from "./Menus";
import type { ShownInstance } from "./ShownInstance";

/**
 * The menu bar and the mouse and the keys in the menus. A click opens a menu
 * or closes it, and while one is open the mouse opens the others by moving onto them.
 */
export class MenuBar {
    private readonly buttons = [...document.querySelectorAll<HTMLElement>("#menubar span")];
    private readonly menus = [...document.querySelectorAll<HTMLElement>(".menu")];
    private readonly fileMenu = elementById("fileMenu");
    private readonly exportMenu = elementById("exportMenu");
    private readonly exportToItem = elementById("exportToItem");
    // An item is also chosen by pressing on the menu bar and releasing on
    // the item.
    private isPressedOnBar = false;

    constructor(instance: ShownInstance) {
        this.connectItems(instance);
        this.buttons.forEach(button => this.listenToButton(button));
        for (const menu of this.menus) {
            menu.addEventListener("mouseover", ev => this.setCurrentItem(targetOf(ev).closest<HTMLElement>(".menu > div")));
            menu.addEventListener("mouseleave", () => this.setCurrentItem(null));
        }
        window.addEventListener("mousedown", ev => {
            this.isPressedOnBar = targetOf(ev).closest("#menubar span") !== null;
        }, true);
        window.addEventListener("mouseup", ev => this.release(ev));
        window.addEventListener("keydown", ev => this.pressKey(ev), true);
        window.addEventListener("blur", hideMenus);
        window.addEventListener("mousedown", ev => {
            if (!targetOf(ev).closest(".menu, #menubar span") && targetOf(ev).tagName !== "CANVAS")
                hideMenus();
        });
    }

    // The items of the File, Export To and Theme menus, of which the extension
    // asks Java's questions and chooses the files.
    private connectItems(instance: ShownInstance): void {
        const connect = (menu: HTMLElement, choose: (item: string) => void) => {
            for (const item of menu.querySelectorAll<HTMLElement>("[data-item]"))
                item.addEventListener("click", () => {
                    hideMenus();
                    choose(item.dataset.item!);
                });
        };
        connect(this.fileMenu, item => instance.post("fileMenu", { item }));
        connect(this.exportMenu, item => instance.post("fileMenu", { item }));
        connect(elementById("themeMenu"), item => instance.chooseThemeItem(item));
    }

    private listenToButton(button: HTMLElement): void {
        const isButtonOpen = () => button.classList.contains("open");
        button.addEventListener("mousedown", ev => {
            ev.preventDefault();
            if (isButtonOpen())
                hideMenus();
            else
                this.openMenu(button);
        });
        button.addEventListener("mouseenter", () => {
            if (!isButtonOpen() && document.querySelector("#menubar .open"))
                this.openMenu(button);
        });
    }

    private openMenu(button: HTMLElement): void {
        hideMenus();
        button.classList.add("open");
        const r = button.getBoundingClientRect();
        showMenu(elementById(button.id.replace("Button", "")), r.left, r.bottom);
    }

    // The item that the mouse or the arrow keys are on. Export To shows its
    // menu, and the other items of the File menu hide it.
    private setCurrentItem(item: HTMLElement | null): void {
        for (const other of document.querySelectorAll(".menu .current"))
            other.classList.remove("current");
        if (item && !item.classList.contains("disabled"))
            item.classList.add("current");
        if (!item || item.parentElement !== this.fileMenu)
            return;
        const isExportTo = item === this.exportToItem, r = item.getBoundingClientRect();
        this.exportToItem.classList.toggle("open", isExportTo);
        if (isExportTo)
            showMenu(this.exportMenu, r.right, r.top - 5);
        else
            this.exportMenu.style.display = "none";
    }

    private release(event: MouseEvent): void {
        // An event that a script sends to the window has no element.
        const item = event.target instanceof Element ? event.target.closest<HTMLElement>(".menu > div") : null;
        if (this.isPressedOnBar && item !== this.exportToItem)
            item?.click();
        this.isPressedOnBar = false;
    }

    // The keys of an open menu, which the graph and the trace do not get.
    private pressKey(event: KeyboardEvent): void {
        const shown = this.menus.filter(isOpen), isCommand = event.ctrlKey || event.metaKey;
        if (shown.length === 0 || isCommand)
            return;
        const isInExport = this.exportMenu.querySelector(".current") !== null;
        const menu = isInExport ? this.exportMenu : shown.find(m => m !== this.exportMenu);
        const isOnExportTo = this.exportToItem.classList.contains("current");
        const keys: { [key: string]: (() => void) | undefined } = {
            Escape: hideMenus,
            ArrowDown: () => this.moveInMenu(menu!, 1),
            ArrowUp: () => this.moveInMenu(menu!, -1),
            ArrowRight: () => isOnExportTo ? this.enterExportMenu() : this.moveInBar(1),
            ArrowLeft: () => isInExport ? this.leaveExportMenu() : this.moveInBar(-1),
            Enter: () => this.chooseCurrentItem()
        };
        const action = keys[event.key];
        if (!action)
            return;
        event.preventDefault();
        event.stopImmediatePropagation();
        action();
    }

    private moveInMenu(menu: HTMLElement, step: number): void {
        const items = ([...menu.children] as HTMLElement[]).filter(item => !item.classList.contains("disabled"));
        if (items.length === 0)
            return;
        const at = items.findIndex(item => item.classList.contains("current"));
        this.setCurrentItem(items[at < 0 ? (step > 0 ? 0 : items.length - 1) : (at + step + items.length) % items.length]);
    }

    private moveInBar(step: number): void {
        const { buttons } = this, at = buttons.findIndex(button => button.classList.contains("open"));
        if (at >= 0)
            this.openMenu(buttons[(at + step + buttons.length) % buttons.length]);
    }

    private enterExportMenu(): void {
        this.setCurrentItem(this.exportToItem);
        this.exportToItem.classList.remove("current");
        this.exportMenu.firstElementChild!.classList.add("current");
    }

    private leaveExportMenu(): void {
        this.exportMenu.style.display = "none";
        this.exportToItem.classList.remove("open");
        for (const item of this.exportMenu.children)
            item.classList.remove("current");
        this.exportToItem.classList.add("current");
    }

    private chooseCurrentItem(): void {
        const item = document.querySelector<HTMLElement>(".menu .current");
        if (item === this.exportToItem)
            this.enterExportMenu();
        else
            item?.click();
    }
}
