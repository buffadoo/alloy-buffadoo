// The graphs of the modern theme: the server sends the boxes and the arrows
// without places, and the page shows the boxes as cards. The graphs before and
// after a step have the same layout, so that an atom is at the same place in both.
import { alignRows } from "./AlignedRows";
import { AtomChanges, type StepChange } from "./AtomChanges";
import type { CardDrag } from "./CardDrag";
import type { GraphState } from "./Graph";
import { GraphArrows } from "./GraphArrows";
import { FoldedParts } from "./FoldedParts";
import { sigOf } from "./GraphFilter";
import { GraphPane } from "./GraphPane";
import { GraphView } from "./GraphView";
import type { Layout, Point, Size } from "./Layout";
import { tableNames } from "./ModelNames";
import { PaneArrows } from "./PaneArrows";
import { PaneCards } from "./PaneCards";
import { PaneMouse } from "./PaneMouse";
import { layoutCards } from "./VizLayout";

export class VizCards {
    readonly view = new GraphView();
    /** Gets the names that the table can have for the atom that the mouse points at. */
    onPoint: (names: string[]) => void = () => {};
    /** The atoms of which the user opened the values. */
    readonly opened = new Set<string>();
    readonly foldedParts = new FoldedParts(() => this.showAgain());
    private readonly moved = new Map<string, Point>();
    private graphs: GraphState[] = [];
    private stepChanges = new Map<string, StepChange>();
    private arrows: GraphArrows | undefined;
    private places: Layout | undefined;

    constructor(private readonly container: HTMLElement) {
        new ResizeObserver(() => this.fitAgain()).observe(container);
    }

    // Shows a graph for each state. The changes have the name of each atom of
    // which the table shows changes. The cards that the user moved go back to
    // their places.
    show(graphs: GraphState[], stepChanges: Map<string, StepChange>): void {
        this.moved.clear();
        this.view.scrollToTop();
        this.graphs = graphs;
        this.showChanges(stepChanges);
    }

    showChanges(stepChanges: Map<string, StepChange>): void {
        this.stepChanges = stepChanges;
        this.showAgain();
    }

    // The atoms in the graphs.
    get atoms(): Set<string> {
        return new Set(this.panes.flatMap(pane => [...pane.cards.keys()]));
    }

    // The name of an atom as the table has it, or the title of a box that is not of an atom.
    nameOf(atom: string): string {
        return sigOf(atom) ? tableNames(atom)[0] : this.panes.map(pane => pane.boxes.get(atom)).find(box => box)!.content.title;
    }

    // The atom in the graphs with a name of the table, or undefined.
    atomNamed(name: string): string | undefined {
        return [...this.atoms].find(atom => tableNames(atom).includes(name));
    }

    // Shows only the arrows of an atom clearly, in all panes. An atom without
    // arrows, or null, shows everything.
    highlight(atom: string | null): void {
        this.onPoint(atom ? tableNames(atom) : []);
        const near = this.arrows?.neighboursOf(atom) ?? new Set<string>();
        for (const pane of this.panes)
            pane.highlight(atom, near);
    }

    // Moves all graphs so that an atom is in the middle.
    goTo(atom: string): void {
        const pane = this.panes.find(({ cards }) => cards.has(atom))!;
        this.view.goTo(pane.areaOf(atom, this.places!.places), pane.div);
    }

    toggleValues(atom: string): void {
        if (!this.opened.delete(atom))
            this.opened.add(atom);
        this.showAgain();
    }

    private get panes(): GraphPane[] {
        return this.view.panes;
    }

    // The width of a card with values of a trace depends on the width of its pane.
    private fitAgain(): void {
        if (!this.view.isFitted)
            return;
        if (this.panes[0]?.traceValues)
            this.showAgain();
        else
            this.view.fit();
    }

    private showAgain(): void {
        const panes = this.view.panes = this.graphs.map(state => new GraphPane(state));
        this.container.replaceChildren(...panes.map(({ div }) => div));
        panes.forEach(pane => pane.limitCardWidth(GraphView.readableWidth(pane.div.clientWidth) - 2));
        const changes = new AtomChanges(this.stepChanges, panes);
        panes.forEach((pane, i) => {
            new PaneMouse(pane, this.view, card => this.dragOf(card));
            new PaneCards(pane, changes, i === 1, this).add();
        });
        for (const [atom, card] of panes[0]?.roots ?? []) {
            const other = panes[1]?.roots.get(atom);
            if (other)
                alignRows(card, other);
        }
        this.arrows = new GraphArrows(panes, changes);
        this.layout();
    }

    private layout(): void {
        const edges = this.arrows!.layoutEdges(), sizes = this.cardSizes();
        if (sizes.size === 0)
            return;
        const { clientWidth, clientHeight } = this.panes[0].div;
        const { places } = this.places = this.view.drawing = layoutCards(sizes, edges, clientWidth / Math.max(1, clientHeight));
        for (const [atom, point] of this.moved)
            if (places.has(atom))
                Object.assign(places.get(atom)!, point);
        this.placeCards();
        this.view.show({ clientWidth, clientHeight });
    }

    // The sizes of the outermost cards. A card is as large as the largest one of its atom.
    private cardSizes(): Map<string, Size> {
        const sizes = new Map<string, Size>();
        for (const [atom, card] of this.panes.flatMap(({ roots }) => [...roots])) {
            const { w, h } = sizes.get(atom) ?? { w: 0, h: 0 };
            sizes.set(atom, { w: Math.max(w, card.offsetWidth + (card.style.width ? 0 : 2)), h: Math.max(h, card.offsetHeight) });
        }
        return sizes;
    }

    // The cards of all panes are placed and measured before the first arrow is
    // drawn, so that the browser does not lay out the page again for each pane.
    private placeCards(): void {
        for (const pane of this.panes)
            pane.placeCards(this.places!.places);
        const drawings = this.panes.map(pane => new PaneArrows(pane, this.arrows!.in(pane), this.places!));
        drawings.forEach(drawing => drawing.draw());
    }

    private dragOf(card: HTMLElement): CardDrag {
        const { atom } = card.closest<HTMLElement>(".root")!.dataset;
        return { move: distance => this.moveCard(atom!, this.view.inGraph(distance)), stop: () => {} };
    }

    private moveCard(atom: string, { x, y }: Point): void {
        const place = this.places!.places.get(atom)!;
        place.x += x;
        place.y += y;
        this.moved.set(atom, { x: place.x, y: place.y });
        this.placeCards();
    }
}
