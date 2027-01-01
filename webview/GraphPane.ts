import { BoxContent } from "./BoxContent";
import { element, svgElement } from "./Elements";
import type { Box, Graph, GraphState } from "./Graph";
import type { Area } from "./Layout";
import type { TlaTraceValues } from "./TlaTraceValues";

/** The place of a card in its pane. */
export interface CardArea extends Area {
    /** The place of the outermost card. */
    root: Area;
    isPart: boolean;
}

function allBoxes(boxes: Box[]): Box[] {
    return boxes.flatMap(box => [box, ...allBoxes(box.parts)]);
}

// The title of a graph. Its list scrolls, so the graph does not get its events.
function paneTitle({ title = "", tooltip = "", details }: GraphState): HTMLElement {
    const text = element("span", "", title);
    text.title = tooltip;
    const div = element("div", "pane-title", text, ...(details ? [details] : []));
    for (const type of ["wheel", "dblclick", "pointerdown"])
        div.addEventListener(type, ev => ev.stopPropagation(), { passive: true });
    return div;
}

/** The part of the page with the graph of one state. */
export class GraphPane {
    private static readonly leastWidthOfTwoColumns = 300;
    readonly svg = svgElement("svg");
    readonly world = element("div", "world", this.svg);
    readonly div = element("div", "card-pane", this.world);
    readonly graph: Graph;
    readonly traceValues: TlaTraceValues | undefined;
    readonly boxes: Map<string, { box: Box, content: BoxContent }>;
    /** The cards of all atoms, and those that are not inside another card. */
    readonly cards = new Map<string, HTMLElement>();
    readonly roots = new Map<string, HTMLElement>();

    constructor(state: GraphState) {
        if (state.title)
            this.div.append(paneTitle(state));
        if (state.graph === undefined)
            this.div.append(element("pre", "pane-error", state.error || ""));
        this.traceValues = state.traceValues;
        this.graph = state.graph || { boxes: [], edges: [] };
        this.boxes = new Map(allBoxes(this.graph.boxes).map(box => [box.atom, { box, content: new BoxContent(box) }]));
    }

    /** The atom of the outermost card around the card of an atom. */
    rootAtomOf(atom: string): string {
        return this.rootOf(atom).dataset.atom!;
    }

    /** Makes the cards with values of a trace narrow enough to read them without a smaller text. */
    limitCardWidth(width: number): void {
        if (!this.traceValues)
            return;
        this.world.style.setProperty("--card-width", width + "px");
        this.world.classList.toggle("narrow", width < GraphPane.leastWidthOfTwoColumns);
    }

    /** Gives each card at least the height for its atom, also the cards inside others. */
    keepHeights(heights: Map<string, number>): void {
        for (const [atom, card] of this.cards)
            card.style.minHeight = heights.get(atom) + "px";
    }

    placeCards(places: Map<string, Area>): void {
        for (const [atom, card] of this.roots) {
            const { x, y, w, h } = places.get(atom)!;
            Object.assign(card.style, { left: x + "px", top: y + "px", width: w + "px", minHeight: h + "px" });
        }
    }

    // The place of a card in the pane, without the zoom.
    areaOf(atom: string, places: Map<string, Area>): CardArea {
        const card = this.cards.get(atom)!, root = this.rootOf(atom), place = places.get(root.dataset.atom!)!;
        // The layout gave a card that is not inside another one its size.
        if (card === root)
            return { ...place, root: place, isPart: false };
        let { x, y } = place;
        for (let e = card; e !== root; e = e.offsetParent as HTMLElement) {
            x += e.offsetLeft + e.offsetParent!.clientLeft;
            y += e.offsetTop + e.offsetParent!.clientTop;
        }
        return { x, y, w: card.offsetWidth, h: card.offsetHeight, root: place, isPart: true };
    }

    // Shows the arrows of an atom and the cards near it clearly, and gives the atom itself a frame.
    highlight(atom: string | null, near: Set<string>): void {
        for (const [name, card] of this.cards)
            card.classList.toggle("pointed", name === atom);
        this.world.classList.toggle("highlighting", near.size > 0);
        const cards = [...near].map(name => this.cards.get(name)).filter(card => card !== undefined);
        for (const root of this.roots.values())
            root.classList.toggle("near", cards.some(card => root.contains(card)));
        for (const e of this.world.querySelectorAll<HTMLElement | SVGElement>("[data-ends]"))
            e.classList.toggle("near", JSON.parse(e.dataset.ends!).includes(atom));
    }

    private rootOf(atom: string): HTMLElement {
        return this.cards.get(atom)!.closest<HTMLElement>(".root")!;
    }
}
