import type { CardDrag } from "./CardDrag";
import { targetOf } from "./Elements";
import type { GraphPane } from "./GraphPane";
import type { GraphView } from "./GraphView";

/**
 * The mouse in a pane. Dragging does what dragOf gives for the card where it begins, or
 * moves all graphs when it begins next to the cards. The wheel moves the graphs, and with Ctrl or Cmd it zooms.
 */
export class PaneMouse {
    constructor({ div }: GraphPane, private readonly view: GraphView, private readonly dragOf: (card: HTMLElement) => CardDrag | undefined) {
        div.addEventListener("wheel", ev => this.turnWheel(ev, div), { passive: false });
        div.addEventListener("dblclick", ev => {
            if (!targetOf(ev).closest(".card"))
                view.fit();
        });
        div.addEventListener("pointerdown", ev => {
            if (ev.button === 0 && !ev.ctrlKey && !targetOf(ev).closest("button"))
                this.drag(targetOf(ev));
        });
    }

    private turnWheel(event: WheelEvent, div: HTMLElement): void {
        event.preventDefault();
        const { left, top } = div.getBoundingClientRect();
        if (event.ctrlKey || event.metaKey)
            this.view.zoom(Math.exp(-event.deltaY / 200), { x: event.clientX - left, y: event.clientY - top });
        else
            this.view.scroll({ x: -event.deltaX, y: -event.deltaY });
    }

    // Moves a card, or all graphs when the target is no card, until the button is released.
    private drag(target: Element): void {
        const card = target.closest<HTMLElement>(".card"), drag = card ? this.dragOf(card) : { move: this.view.move.bind(this.view), stop: () => {} };
        const move = (event: PointerEvent) => drag?.move({ x: event.movementX, y: event.movementY }, event);
        const stop = (event: PointerEvent) => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", stop);
            drag?.stop(event);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", stop);
    }
}
