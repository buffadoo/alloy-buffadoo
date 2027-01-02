import { elementById } from "./Elements";
import { checkMark, menuItem, showMenu } from "./Menus";
import type { ShownInstance } from "./ShownInstance";

/** The menu with the types that are projected and with what the graphs show. */
export class ProjectionMenus {
    private readonly projectionMenu = elementById("projectionMenu");

    constructor(private readonly instance: ShownInstance) {}

    // The projection menu, which Java fills when the button is pressed:
    // an item for each type that can be projected, checked when it is
    // projected.
    openProjection(button: HTMLElement): void {
        const projection = this.instance.view?.projection;
        if (!projection)
            return;
        const types = projection.items.map(({ name, on }, index) => this.item(on, name, { action: "projection", index }));
        const orders = (projection.orderedSigs ?? []).map(({ name, on }, index) =>
            this.item(on, "Steps from each " + name + " to the next", { action: "orderedSig", index }));
        this.open(this.projectionMenu, button, [...types, ...orders, ...this.choices()]);
    }

    // Hides what is the same in the states shown, and the changes that the
    // predicates of the step are not about, both without a trace null,
    // and shows the sig of each atom, for a metamodel null.
    private choices(): HTMLElement[] {
        const { changesOnly, predicateChangesOnly, showsSigs, lightColors } = this.instance.view!.projection;
        const choices: [string, string, boolean | null][] = [
            ["Only what changed", "changesOnly", changesOnly],
            ["Only the changes of the predicate", "predicateChangesOnly", changesOnly ? predicateChangesOnly : null],
            ["Sig and parents of each atom", "showSigs", showsSigs],
            ["Light colours", "lightColors", lightColors]];
        return choices.flatMap(([text, action, isOn]) => typeof isOn === "boolean" ? [this.choice(text, action, isOn)] : []);
    }

    private choice(text: string, action: string, isOn: boolean): HTMLElement {
        const item = this.item(isOn, text, { action, on: !isOn });
        item.id = action;
        // Without a trace each choice has a line above it.
        item.classList.toggle("first", action === "changesOnly" || this.instance.view!.projection.changesOnly === null);
        return item;
    }

    private item(isOn: boolean, text: string, action: Parameters<ShownInstance["sendAction"]>[0]): HTMLElement {
        const item = menuItem("", () => this.instance.sendAction(action));
        item.append(checkMark(isOn), text);
        return item;
    }

    // Java shows the menu at (10, 10) of the button.
    private open(menu: HTMLElement, button: HTMLElement, items: HTMLElement[]): void {
        menu.replaceChildren(...items);
        const r = button.getBoundingClientRect();
        showMenu(menu, r.left + 10, r.top + 10);
    }
}
