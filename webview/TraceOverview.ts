import { elementById } from "./Elements";
import { draw, sizedContext } from "./JavaDrawing";
import type { ShownInstance } from "./ShownInstance";

/**
 * The overview of the trace of Java's Alloy. The server paints it at a width of
 * 0, and VizGUI centers it with this.getWidth() / 2.
 */
export class TraceOverview {
    private readonly canvas = elementById<HTMLCanvasElement>("trace");

    constructor(private readonly instance: ShownInstance) {
        this.canvas.addEventListener("click", ev => {
            const r = this.canvas.getBoundingClientRect();
            if (ev.button === 0)
                instance.sendAction({ action: "traceClick", x: Math.floor(ev.clientX - r.left) - this.shift, y: Math.floor(ev.clientY - r.top) });
        });
        window.addEventListener("resize", () => this.draw());
    }

    draw(): void {
        const trace = this.instance.view?.trace;
        this.canvas.style.display = trace ? "block" : "none";
        if (!trace)
            return;
        const width = this.canvas.clientWidth, ctx = sizedContext(this.canvas, width, trace.height);
        ctx.fillStyle = "#eeeeee";
        ctx.fillRect(0, 0, width, trace.height);
        ctx.translate(this.shift, 0);
        draw(ctx, trace.commands, 13);
    }

    private get shift(): number {
        return Math.floor(this.canvas.clientWidth / 2);
    }
}
