import { elementById, targetOf } from "./Elements";
import type { GraphFilters } from "./GraphFilters";
import type { JavaPane, JavaPanes } from "./JavaPanes";
import { isModern } from "./Look";
import { hideMenus, showMenu } from "./Menus";
import type { ShownInstance } from "./ShownInstance";
import type { VizCards } from "./VizCards";
import type { ViewerEventKind } from "../src/visualizer/webviewProtocol";

/** The menu of a right click on a graph, and the zoom buttons for all graphs that are shown. */
export class GraphMenu {
    private readonly menu = elementById("popup");
    private pane: JavaPane | undefined;

    constructor(private readonly instance: ShownInstance, private readonly panes: JavaPanes, private readonly cards: VizCards,
                private readonly filters: GraphFilters) {
        panes.onContextMenu = (pane, ev) => this.openOnPane(pane, ev);
        elementById("cards").addEventListener("contextmenu", ev => this.openOnCards(ev));
        for (const item of this.menu.querySelectorAll<HTMLElement>("[data-kind]"))
            item.addEventListener("click", () => {
                hideMenus();
                if (this.pane)
                    this.choose(this.pane, item.dataset.kind!);
            });
        for (const button of document.querySelectorAll<HTMLElement>("#zoom button"))
            button.addEventListener("click", () => this.zoomCards(button.dataset.kind!));
    }

    private openOnPane(pane: JavaPane, event: MouseEvent): void {
        this.pane = pane;
        this.putFilterItems([]);
        this.menu.style.left = event.pageX + "px";
        this.menu.style.top = event.pageY + "px";
        this.menu.style.display = "block";
    }

    private openOnCards(event: MouseEvent): void {
        event.preventDefault();
        hideMenus();
        const pane = targetOf(event).closest(".card-pane")!;
        this.pane = this.panes.at([...pane.parentElement!.children].indexOf(pane));
        this.putFilterItems(this.filters.itemsAt(targetOf(event)));
        showMenu(this.menu, event.clientX, event.clientY);
    }

    private putFilterItems(items: HTMLElement[]): void {
        this.menu.querySelectorAll(".filter").forEach(item => item.remove());
        items.forEach(item => item.classList.add("filter"));
        items.at(-1)?.classList.add("last-filter");
        this.menu.prepend(...items);
    }

    private choose(pane: JavaPane, kind: string): void {
        if (kind === "export")
            this.instance.post("exportDialog", { pane: pane.index });
        else if (isModern())
            this.zoomCards(kind);
        else {
            pane.isFitted = kind === "zoomToFit";
            this.panes.sendEvent(pane, kind as ViewerEventKind);
        }
    }

    private zoomCards(kind: string): void {
        if (kind === "zoomToFit")
            this.cards.view.fit();
        else
            this.cards.view.zoom(kind === "zoomIn" ? 1.25 : 0.8);
    }
}
