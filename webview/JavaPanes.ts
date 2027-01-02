import { elementById } from "./Elements";
import { draw, sizedContext } from "./JavaDrawing";
import type { Extension } from "./Extension";
import { hideMenus, isOpen } from "./Menus";
import type { ShownInstance } from "./ShownInstance";
import type { Drawing, PaneDrawing } from "./View";
import type { ViewerEventKind } from "../src/visualizer/webviewProtocol";

/** A part of the page in which the graph of a state is drawn as Java does. */
export interface JavaPane {
    index: number;
    div: HTMLElement;
    canvas: HTMLCanvasElement;
    error: HTMLElement;
    /** The scale of the last drawing that the server made for this pane. */
    scale: number | undefined;
    /** Whether the graph is fitted to the pane when the pane changes size. */
    isFitted: boolean;
}

type MouseEventKind = "move" | "drag";

// The server begins each drawing with its scale.
function scaleOf(drawing: Drawing): number {
    return drawing.commands[0][1] as number;
}

// The right button, or on a Mac the left button with Ctrl.
function opensPopup({ button, ctrlKey }: MouseEvent): boolean {
    return button === 2 || (button === 0 && ctrlKey);
}

/** The graphs as Java's Alloy draws them, and their mouse events for the server. */
export class JavaPanes {
    /** Called when the user presses the right button in a pane. */
    onContextMenu: (pane: JavaPane, event: MouseEvent) => void = () => {};
    private readonly container = elementById("panes");
    private readonly popup = elementById("popup");
    private panes: JavaPane[] = [];
    // Moves and drags are sent at most once per frame. The pane in which the
    // left button went down gets the drags and the release, also outside its canvas.
    private pressedPane: JavaPane | null = null;
    private pendingMove: { pane: JavaPane, kind: MouseEventKind, x: number, y: number } | null = null;
    // A pane that changes size is fitted again, unless the user zoomed.
    private readonly paneSizes = new ResizeObserver(entries => {
        for (const pane of this.panes)
            if (pane.isFitted && pane.div.clientWidth > 0 && entries.some(entry => entry.target === pane.div))
                this.fit(pane);
    });

    constructor(private readonly instance: ShownInstance, private readonly extension: Extension) {
        window.addEventListener("mousemove", ev => {
            if (this.pressedPane !== null && ev.target !== this.pressedPane.canvas)
                this.sendMove(this.pressedPane, "drag", ev);
        });
        window.addEventListener("mouseup", ev => {
            if (ev.button === 0)
                this.release(ev);
        });
    }

    at(index: number): JavaPane | undefined {
        return this.panes[index];
    }

    setVisible(isVisible: boolean): void {
        this.container.style.display = isVisible ? "flex" : "none";
    }

    makePanes(count: number): void {
        if (this.panes.length === count)
            return;
        this.paneSizes.disconnect();
        this.panes = Array.from({ length: count }, (_, index) => this.makePane(index));
        this.container.replaceChildren(...this.panes.map(pane => pane.div));
        this.panes.forEach(pane => this.paneSizes.observe(pane.div));
    }

    // The second graph is hidden when it is the same as the first.
    hideSecond(isHidden: boolean): void {
        if (this.panes.length === 2)
            this.panes[1].div.style.display = isHidden ? "none" : "";
    }

    // A graph that the server made anew is fitted to its pane, and is
    // drawn when the server sends it at that scale. The server keeps the
    // scale of a graph that it shows again.
    show(index: number, drawing: PaneDrawing): void {
        const pane = this.panes[index], isNew = drawing.error === undefined && scaleOf(drawing) !== pane.scale;
        if (this.extension.isConnected && isNew)
            this.fit(pane);
        else
            this.drawOn(pane, drawing);
    }

    // Draws a graph that the server drew again, as after a mouse event.
    showAgain(index: number, drawing: Drawing): void {
        const pane = this.panes[index];
        pane.scale = scaleOf(drawing);
        this.drawOn(pane, drawing);
    }

    sendEvent(pane: JavaPane, kind: ViewerEventKind, x = 0, y = 0): void {
        this.instance.post("viewerEvent", {
            pane: pane.index, kind, x: Math.floor(x), y: Math.floor(y),
            viewportWidth: pane.div.clientWidth, viewportHeight: pane.div.clientHeight });
    }

    private fit(pane: JavaPane): void {
        pane.isFitted = true;
        this.sendEvent(pane, "zoomToFit");
    }

    // Draws the graph on the background of the pane, white as Java's
    // GraphViewer does, or the error that Java shows instead.
    private drawOn({ canvas, error }: JavaPane, drawing: PaneDrawing): void {
        const isError = drawing.error !== undefined;
        canvas.style.display = isError ? "none" : "block";
        error.style.display = isError ? "block" : "none";
        if (drawing.error !== undefined) {
            error.textContent = drawing.error;
            return;
        }
        const { width, height, commands } = drawing, ctx = sizedContext(canvas, width, height);
        canvas.style.width = width + "px";
        ctx.clearRect(0, 0, width, height);
        draw(ctx, commands, 12);
    }

    private makePane(index: number): JavaPane {
        const div = document.createElement("div"), canvas = document.createElement("canvas"), error = document.createElement("pre");
        div.className = "pane";
        canvas.width = canvas.height = 0;
        error.style.display = "none";
        div.append(canvas, error);
        const pane: JavaPane = { index, div, canvas, error, scale: undefined, isFitted: false };
        this.listen(pane);
        return pane;
    }

    private listen(pane: JavaPane): void {
        const { canvas } = pane;
        canvas.addEventListener("mousemove", ev => {
            if (isOpen(this.popup))
                return;
            if (this.pressedPane === null)
                this.sendMove(pane, "move", ev);
            else if (this.pressedPane === pane)
                this.sendMove(pane, "drag", ev);
        });
        canvas.addEventListener("mousedown", ev => {
            hideMenus();
            this.press(pane, ev);
            ev.preventDefault();
        });
        canvas.addEventListener("mouseleave", () => {
            if (this.pressedPane === null && !isOpen(this.popup)) {
                this.flushMove();
                this.sendEvent(pane, "exit");
            }
        });
        canvas.addEventListener("contextmenu", ev => ev.preventDefault());
    }

    private press(pane: JavaPane, event: MouseEvent): void {
        this.flushMove();
        const { x, y } = this.pointOf(pane, event);
        if (opensPopup(event)) {
            this.sendEvent(pane, "popup", x, y);
            this.onContextMenu(pane, event);
        } else if (event.button === 0) {
            this.pressedPane = pane;
            this.sendEvent(pane, "press", x, y);
        }
    }

    private release(event: MouseEvent): void {
        const pane = this.pressedPane;
        if (pane === null)
            return;
        this.pressedPane = null;
        this.flushMove();
        const { x, y } = this.pointOf(pane, event);
        this.sendEvent(pane, "release", x, y);
    }

    private pointOf(pane: JavaPane, event: MouseEvent): { x: number, y: number } {
        const r = pane.canvas.getBoundingClientRect();
        return { x: event.clientX - r.left, y: event.clientY - r.top };
    }

    private sendMove(pane: JavaPane, kind: MouseEventKind, event: MouseEvent): void {
        const isFirst = this.pendingMove === null;
        this.pendingMove = { pane, kind, ...this.pointOf(pane, event) };
        if (isFirst)
            requestAnimationFrame(() => this.flushMove());
    }

    private flushMove(): void {
        if (this.pendingMove === null)
            return;
        const { pane, kind, x, y } = this.pendingMove;
        this.pendingMove = null;
        this.sendEvent(pane, kind, x, y);
    }
}
