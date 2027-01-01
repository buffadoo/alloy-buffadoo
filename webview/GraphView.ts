import type { GraphPane } from "./GraphPane";
import type { Area, Point } from "./Layout";

/** The part of the graphs that the window shows. It is the same for all panes. */
export class GraphView {
    private static readonly margin = 12;
    private static readonly smallestReadableScale = 0.9;
    /** Whether the graphs get the size of the window when they are shown. */
    isFitted = true;
    panes: GraphPane[] = [];
    drawing: { width: number, height: number } | undefined;
    private origin: Point = { x: 0, y: 0 };
    private scale = 1;
    /** The distance from the top of a graph that is higher than its pane. */
    private scrolled = 0;

    /**
     * The top is the room above the graphs, such as for the name of a pane. Graphs that are always
     * readable do not get smaller to fit in the height of the pane, as those with the values of a trace.
     */
    constructor(private readonly top = 52, private readonly isAlwaysReadable = false) {}

    /** The width of a card that is readable in a pane of this width. */
    static readableWidth(paneWidth: number): number {
        return (paneWidth - 2 * GraphView.margin) / GraphView.smallestReadableScale;
    }

    /** Shows the graphs, of which the size is known already, after they are laid out. */
    show(paneSize: { clientWidth: number, clientHeight: number }): void {
        if (this.isFitted)
            this.fit(paneSize);
        else
            this.apply();
    }

    fit(paneSize: { clientWidth: number, clientHeight: number } | undefined = this.panes[0]?.div): void {
        this.isFitted = true;
        if (!this.drawing || !paneSize)
            return;
        const { clientWidth, clientHeight } = paneSize, { width, height } = this.drawing, { margin } = GraphView, { top } = this;
        const heightInPane = clientHeight - top - margin;
        this.scale = this.fittingScale(this.drawing, paneSize);
        this.scrolled = Math.max(0, Math.min(this.scrolled, height * this.scale - heightInPane));
        this.origin = { x: Math.max(margin, (clientWidth - width * this.scale) / 2), y: top - this.scrolled };
        this.apply();
    }

    /** The width that a drawing takes in a pane of at most this size. */
    fittingWidth(drawing: { width: number, height: number }, paneSize: { clientWidth: number, clientHeight: number }): number {
        return Math.ceil(drawing.width * this.fittingScale(drawing, paneSize)) + 2 * GraphView.margin;
    }

    private fittingScale({ width, height }: { width: number, height: number }, { clientWidth, clientHeight }: { clientWidth: number, clientHeight: number }): number {
        const scaleOfWidth = (clientWidth - 2 * GraphView.margin) / width, heightInPane = clientHeight - this.top - GraphView.margin;
        const smallest = this.isScrolled ? Math.min(GraphView.smallestReadableScale, scaleOfWidth) : 0;
        return Math.max(0.1, smallest, Math.min(1.15, scaleOfWidth, heightInPane / height));
    }

    // Zooms by the factor and keeps the point of the pane at its place.
    zoom(factor: number, at?: Point): void {
        if (this.panes.length === 0)
            return;
        const { clientWidth, clientHeight } = this.panes[0].div, point = at || { x: clientWidth / 2, y: clientHeight / 2 };
        const scale = Math.max(0.1, Math.min(4, this.scale * factor)), change = scale / this.scale, { x, y } = this.origin;
        this.scale = scale;
        this.moveTo({ x: point.x - (point.x - x) * change, y: point.y - (point.y - y) * change });
    }

    /** Shows the next graphs from the top. */
    scrollToTop(): void {
        this.scrolled = 0;
    }

    /** Scrolls the fitted values of a trace between their top and bottom, and moves any other graphs. */
    scroll(distance: Point): void {
        if (!this.isFitted || !this.isScrolled)
            return this.move(distance);
        this.scrolled -= distance.y;
        this.fit();
    }

    /** Scrolls the fitted graphs so that this part of their height is in sight, or else its top. */
    reveal(top: number, bottom: number): void {
        if (!this.isFitted || this.panes.length === 0)
            return;
        const heightInPane = this.panes[0].div.clientHeight - this.top - GraphView.margin;
        this.scrolled = Math.min(top * this.scale, Math.max(this.scrolled, bottom * this.scale - heightInPane));
        this.fit();
    }

    // Whether fitted graphs that are higher than the pane are scrolled.
    private get isScrolled(): boolean {
        return this.isAlwaysReadable || this.panes[0]?.traceValues !== undefined;
    }

    move({ x, y }: Point): void {
        this.moveTo({ x: this.origin.x + x, y: this.origin.y + y });
    }

    /** Moves the graphs so that an area is in the middle of its pane, large enough to read. */
    goTo({ x, y, w, h }: Area, { clientWidth, clientHeight }: HTMLElement): void {
        this.scale = Math.max(0.8, this.scale);
        this.moveTo({ x: clientWidth / 2 - (x + w / 2) * this.scale, y: clientHeight / 2 - (y + h / 2) * this.scale });
    }

    /** A distance in the window as a distance in the graphs. */
    inGraph({ x, y }: Point): Point {
        return { x: x / this.scale, y: y / this.scale };
    }

    private moveTo(origin: Point): void {
        this.isFitted = false;
        this.origin = origin;
        this.apply();
    }

    private apply(): void {
        const { x, y } = this.origin;
        for (const { world, div } of this.panes) {
            world.style.transform = `translate(${x}px, ${y}px) scale(${this.scale})`;
            div.style.backgroundPosition = `${x}px ${y}px`;
        }
    }
}
