// The menus of the page. Each is an element with the class "menu", and its
// items are the elements in it.
import { textSpan } from "./Elements";
import { isModern } from "./Look";
import { imageOf } from "./ToolbarImages";

export function hideMenus(): void {
    for (const menu of document.querySelectorAll<HTMLElement>(".menu"))
        menu.style.display = "none";
    for (const item of document.querySelectorAll("#menubar .open, .menu .open, .menu .current"))
        item.classList.remove("open", "current");
}

export function isOpen(menu: HTMLElement): boolean {
    return menu.style.display === "block";
}

// Shows a menu at a point of the window, moved to the left and up when it
// does not fit.
export function showMenu(menu: HTMLElement, left: number, top: number): void {
    menu.style.display = "block";
    const right = document.documentElement.clientWidth - menu.offsetWidth;
    menu.style.left = (Math.max(0, Math.min(left, right)) + window.scrollX) + "px";
    const bottom = document.documentElement.clientHeight - menu.offsetHeight;
    menu.style.top = (Math.max(0, Math.min(top, bottom)) + window.scrollY) + "px";
}

export function openMenuBelow(menu: HTMLElement, button: HTMLElement, items: HTMLElement[]): void {
    hideMenus();
    menu.replaceChildren(...items);
    const r = button.getBoundingClientRect();
    showMenu(menu, r.left, r.bottom + 4);
}

export function menuItem(text: string, onClick: () => void): HTMLDivElement {
    const div = document.createElement("div");
    div.textContent = text;
    div.addEventListener("click", () => {
        hideMenus();
        onClick();
    });
    return div;
}

export function checkMark(isOn: boolean): HTMLElement {
    return isModern() ? textSpan(isOn ? "\u2713" : "", "check-mark") : imageOf(isOn ? "cb1" : "cb0");
}
