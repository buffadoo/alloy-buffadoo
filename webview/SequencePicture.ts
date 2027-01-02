import { AtomChanges } from "./AtomChanges";
import type { CardActions } from "./CardActions";
import { type ContainmentChoice, ContainmentDrag } from "./ContainmentDrag";
import { element } from "./Elements";
import { FoldedParts } from "./FoldedParts";
import type { GraphState } from "./Graph";
import { GraphPane } from "./GraphPane";
import { GraphView } from "./GraphView";
import type { Layout, Point, Size } from "./Layout";
import { PaneCards } from "./PaneCards";
import { PaneMouse } from "./PaneMouse";
import { SequenceGraphs } from "./SequenceGraphs";
import type { Sequence } from "./View";
import { layoutCards } from "./VizLayout";

/** The step that the picture shows. */
export interface PicturedStep extends Pick<GraphState, "traceValues"> {
    before: number;
    after: number;
    /** The state after the step from a state. */
    nextOf: (state: number) => number;
}

/**
 * The cards of the state after a step. The diagram beside them has the arrows. A card has
 * the same place and size in all states, so that only what a step changes moves.
 */
export class SequencePicture implements CardActions {
    readonly opened = new Set<string>();
    readonly foldedParts = new FoldedParts(() => this.layOutAgain());
    readonly div = element("div", "sequence-picture");
    private readonly view = new GraphView(20, true);
    private sequence: Sequence | undefined;
    private step: PicturedStep | undefined;
    /** The heights and places of the cards and the trace that they are for. The server sends the trace again for each step. */
    private layout: { trace: string, heights: Map<string, number>, places: Layout } | undefined;

    /** The container has the picture and the diagram beside it. */
    constructor(private readonly container: HTMLElement, private readonly choice: ContainmentChoice) {
        new ResizeObserver(() => this.layOutAgain()).observe(container);
    }

    show(sequence: Sequence, step: PicturedStep): void {
        const isNewStep = this.step?.before !== step.before;
        this.sequence = sequence;
        this.step = step;
        this.showAgain(isNewStep);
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

    private showAgain(isNewStep = false): void {
        if (!this.sequence || !this.step || this.div.clientWidth === 0)
            return;
        const graphs = new SequenceGraphs(this.sequence), { before, after } = this.step, trace = JSON.stringify(this.sequence);
        if (this.layout?.trace !== trace)
            this.layout = { trace, ...this.layoutOf(graphs, this.step) };
        const layout = this.layout.places;
        this.container.style.setProperty("--picture", this.view.fittingWidth(layout, this.largestSize) + "px");
        const { pane, changes } = this.paneOfStep(graphs, this.step, [before]);
        this.div.replaceChildren(pane.div);
        this.addCards(pane, changes);
        pane.keepHeights(this.layout.heights);
        pane.placeCards(layout.places);
        const { containments } = this.sequence.picture;
        const possible = { containments, inGraph: (distance: Point) => this.view.inGraph(distance), choice: this.choice };
        new PaneMouse(pane, this.view, card => ContainmentDrag.of(card, pane, possible));
        for (const [atom, card] of pane.cards)
            card.classList.toggle("draggable", containments.some(({ parts }) => parts.includes(atom)));
        this.view.panes = [pane];
        this.view.drawing = layout;
        this.view.show(this.div);
        if (isNewStep)
            this.reveal(pane, before === after ? [] : [...graphs.changesBetween(before, after).keys()], layout.places);
    }

    // The state after a step with what the step changes, and with the arrows of some steps.
    private paneOfStep(graphs: SequenceGraphs, { before, after, traceValues }: Omit<PicturedStep, "nextOf">, arrowSteps: number[]): { pane: GraphPane, changes: AtomChanges } {
        const old = new GraphPane({ graph: graphs.graphOf(before, []) }), pane = new GraphPane({ traceValues, graph: graphs.graphOf(after, arrowSteps) });
        return { pane, changes: new AtomChanges(before === after ? new Map() : graphs.changesBetween(before, after), [old, pane]) };
    }

    // Brings the cards that the step changes in sight, and above all those at its arrows.
    private reveal(pane: GraphPane, changedAtoms: string[], places: Layout["places"]): void {
        for (const atoms of [changedAtoms, pane.graph.edges.flatMap(({ from, to }) => [from, to])]) {
            const areas = atoms.map(atom => places.get(pane.rootAtomOf(atom))!);
            if (areas.length > 0)
                this.view.reveal(Math.min(...areas.map(({ y }) => y)), Math.max(...areas.map(({ y, h }) => y + h)));
        }
    }

    // The picture can have half of the width. The rest is for the diagram.
    private get largestSize(): { clientWidth: number, clientHeight: number } {
        return { clientWidth: this.container.clientWidth / 2, clientHeight: this.div.clientHeight };
    }

    private addCards(pane: GraphPane, changes: AtomChanges): void {
        pane.limitCardWidth(GraphView.readableWidth(this.largestSize.clientWidth) - 2);
        new PaneCards(pane, changes, true, this).add();
    }

    // The heights and places of the cards, each as large as after the step after which it is largest.
    private layoutOf(graphs: SequenceGraphs, { traceValues, nextOf }: PicturedStep): { heights: Map<string, number>, places: Layout } {
        const { states, steps } = this.sequence!, sizes = new Map<string, Size>();
        const allSteps = steps.map((_, step) => step), last = states.length - 1;
        const shownSteps = [...allSteps.map(before => ({ before, after: nextOf(before) })), { before: last, after: last }];
        const shownPanes = shownSteps.map(step => this.paneOfStep(graphs, { ...step, traceValues }, allSteps)), panes = shownPanes.map(({ pane }) => pane);
        this.div.replaceChildren(...panes.map(({ div }) => div));
        shownPanes.forEach(({ pane, changes }) => this.addCards(pane, changes));
        const heights = new Map<string, number>();
        for (const [atom, { offsetHeight }] of panes.flatMap(({ cards }) => [...cards]))
            heights.set(atom, Math.max(heights.get(atom) ?? 0, offsetHeight));
        panes.forEach(pane => pane.keepHeights(heights));
        for (const [atom, { offsetWidth, offsetHeight }] of panes.flatMap(({ roots }) => [...roots])) {
            const { w, h } = sizes.get(atom) ?? { w: 0, h: 0 };
            sizes.set(atom, { w: Math.max(w, offsetWidth + 2), h: Math.max(h, offsetHeight) });
        }
        return { heights, places: layoutCards(sizes, [], this.largestSize.clientWidth / Math.max(1, this.largestSize.clientHeight)) };
    }
}
