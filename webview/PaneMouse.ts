import { targetOf } from "./Elements";
import type { GraphPane } from "./GraphPane";
import type { GraphView } from "./GraphView";
import type { Point } from "./Layout";

/**
 * The mouse in a pane. Dragging moves a card, or all graphs when it begins next
 * to the cards. The wheel moves the graphs, and with Ctrl or Cmd it zooms.
 */
export class PaneMouse {
    constructor({ div }: GraphPane, private readonly view: GraphView, private readonly moveCard: (atom: string, distance: Point) => void) {
        div.addEventListener("wheel", ev => this.turnWheel(ev, div), { passive: false });
        div.addEventListener("dblclick", ev => {
            if (!targetOf(ev).closest(".card"))
                view.fit();
        });
        div.addEventListener("pointerdown", ev => {
            if (ev.button === 0 && !ev.ctrlKey && !targetOf(ev).closest("button"))
                this.drag(targetOf(ev).closest<HTMLElement>(".root")?.dataset.atom);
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

    // Moves the card of the atom, or all graphs without an atom, until the button is released.
    private drag(atom: string | undefined): void {
        const move = ({ movementX: x, movementY: y }: PointerEvent) =>
            atom === undefined ? this.view.move({ x, y }) : this.moveCard(atom, this.view.inGraph({ x, y }));
        const stop = () => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", stop);
        };
        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", stop);
    }
}
