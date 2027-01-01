import { AtomChanges } from "./AtomChanges";
import type { CardActions } from "./CardActions";
import { element, svgElement } from "./Elements";
import { FoldedParts } from "./FoldedParts";
import type { GraphState } from "./Graph";
import { GraphArrows } from "./GraphArrows";
import { GraphPane } from "./GraphPane";
import { GraphView } from "./GraphView";
import type { Layout, Size } from "./Layout";
import { PaneArrows } from "./PaneArrows";
import { PaneCards } from "./PaneCards";
import { PaneMouse } from "./PaneMouse";
import { SequenceGraphs } from "./SequenceGraphs";
import type { TlaTraceValues } from "./TlaTraceValues";
import type { Sequence } from "./View";
import { layoutCards } from "./VizLayout";

/** The step that the picture shows. */
export interface PicturedStep extends Pick<GraphState, "traceValues"> {
    before: number;
    after: number;
}

/**
 * The cards of the state after a step, with the arrows of the step. A card has
 * the same place in all states, so that only what a step changes moves.
 */
export class SequencePicture implements CardActions {
    readonly opened = new Set<string>();
    readonly foldedParts = new FoldedParts(() => this.layOutAgain());
    readonly div = element("div", "sequence-picture");
    private readonly view = new GraphView(20);
    private sequence: Sequence | undefined;
    private step: PicturedStep | undefined;
    /** The places of the cards and the trace that they are for. The server sends the trace again for each step. */
    private layout: { trace: string, places: Layout } | undefined;

    /** The container has the picture and the diagram beside it. */
    constructor(private readonly container: HTMLElement) {
        new ResizeObserver(() => this.layOutAgain()).observe(container);
    }

    show(sequence: Sequence, step: PicturedStep): void {
        const isNewStep = this.step?.before !== step.before;
        this.sequence = sequence;
        this.step = step;
        this.showAgain();
        if (isNewStep)
            this.moveDots();
    }

    toggleValues(atom: string): void {
        if (!this.opened.delete(atom))
            this.opened.add(atom);
        this.layOutAgain();
    }

    highlight(): void {}

    private layOutAgain(): void {
        this.layout = undefined;
        this.showAgain();
    }

    private showAgain(): void {
        if (!this.sequence || !this.step || this.div.clientWidth === 0)
            return;
        const graphs = new SequenceGraphs(this.sequence), { before, after } = this.step, trace = JSON.stringify(this.sequence);
        if (this.layout?.trace !== trace)
            this.layout = { trace, places: this.layoutOf(graphs, this.step.traceValues) };
        const layout = this.layout.places;
        this.container.style.setProperty("--picture", this.view.fittingWidth(layout, this.largestSize) + "px");
        const old = new GraphPane({ graph: graphs.graphOf(before, []) }), pane = new GraphPane({ ...this.step, graph: graphs.graphOf(after, [before]) });
        this.div.replaceChildren(pane.div);
        const changes = new AtomChanges(before === after ? new Map() : graphs.changesBetween(before, after), [old, pane]);
        this.addCards(pane, changes);
        pane.placeCards(layout.places);
        const arrows = new GraphArrows([pane], changes).in(pane).filter(({ ends }) => ends.from !== ends.to);
        new PaneArrows(pane, arrows, layout).draw();
        new PaneMouse(pane, this.view, () => {});
        this.view.panes = [pane];
        this.view.drawing = layout;
        this.view.show(this.div);
    }

    // The picture can have half of the width. The rest is for the diagram.
    private get largestSize(): { clientWidth: number, clientHeight: number } {
        return { clientWidth: this.container.clientWidth / 2, clientHeight: this.div.clientHeight };
    }

    private addCards(pane: GraphPane, changes: AtomChanges): void {
        pane.limitCardWidth(GraphView.readableWidth(this.largestSize.clientWidth) - 2);
        new PaneCards(pane, changes, true, this).add();
    }

    // The places of the cards, each as large as in the state in which it is largest.
    private layoutOf(graphs: SequenceGraphs, traceValues: TlaTraceValues | undefined): Layout {
        const { states, steps } = this.sequence!, sizes = new Map<string, Size>(), noChanges = new AtomChanges(new Map(), []);
        const panes = states.map((_, state) => new GraphPane({ graph: graphs.graphOf(state, steps.map((_, step) => step)), traceValues }));
        this.div.replaceChildren(...panes.map(({ div }) => div));
        panes.forEach(pane => this.addCards(pane, noChanges));
        for (const [atom, { offsetWidth, offsetHeight }] of panes.flatMap(({ roots }) => [...roots])) {
            const { w, h } = sizes.get(atom) ?? { w: 0, h: 0 };
            sizes.set(atom, { w: Math.max(w, offsetWidth + 2), h: Math.max(h, offsetHeight) });
        }
        const edges = panes.flatMap(pane => new GraphArrows([pane], noChanges).layoutEdges());
        const edgesByKey = new Map(edges.map(edge => [edge.key, edge]));
        return layoutCards(sizes, [...edgesByKey.values()], this.largestSize.clientWidth / Math.max(1, this.largestSize.clientHeight));
    }

    // Moves a dot along each arrow of the step.
    private moveDots(): void {
        if (matchMedia("(prefers-reduced-motion: reduce)").matches)
            return;
        for (const line of this.div.querySelectorAll<SVGPathElement>(".edge:not(.head)")) {
            const dot = svgElement("circle");
            dot.setAttribute("class", "sequence-dot");
            dot.setAttribute("r", "6");
            dot.style.offsetPath = `path("${line.getAttribute("d")}")`;
            line.after(dot);
            dot.addEventListener("animationend", () => dot.remove());
        }
    }
}
