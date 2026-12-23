// The graphs of the modern theme: the server sends the boxes and the arrows
// without places, and the page shows the boxes as cards. The graphs before and
// after a step have the same layout, so that an atom is at the same place in both.
import type { Arrow, Box, Graph, GraphState } from "./Graph";
import { sigOf } from "./GraphFilter";
import { type Area, type Layout, type Point, type Route, type Size, layoutCards } from "./VizLayout";

/** The lines of a box by what they tell. */
interface BoxContent {
    kind: string;
    title: string;
    notes: string[];
    values: Map<string, string>;
}

interface ValueChange {
    before: string;
    after: string;
}

/** What the table of a step tells of an atom. */
export interface StepChange {
    kind: "" | "new" | "gone" | "changed";
    /** The sets that the atom gets into or leaves. */
    sets: Map<string, "added" | "removed">;
}

/** The part of the page with the graph of one state. */
interface Pane {
    div: HTMLElement;
    world: HTMLElement;
    svg: SVGSVGElement;
    graph: Graph;
    /** The cards of all atoms, and those that are not inside another card. */
    cards: Map<string, HTMLElement>;
    roots: Map<string, HTMLElement>;
    boxes: Map<string, { box: Box, content: BoxContent }>;
}

/** An arrow with the panes that it is in. */
interface DrawnArrow extends Arrow {
    key: string;
    isBoth: boolean;
    panes: Set<Pane>;
    /** The atoms of the outermost cards at the ends. */
    ends: { from: string, to: string };
    /** The classes that tell whether the step adds or removes the arrow. */
    sign: string;
    labels: Map<Pane, HTMLElement>;
    labelSize: Size;
}

interface CardArea extends Area {
    /** The place of the outermost card. */
    root: Area;
    isPart: boolean;
}

type Side = "top" | "bottom" | "left" | "right";

/** An end of an arrow at the side of a card. */
interface ArrowEnd {
    edge: DrawnArrow;
    which: "from" | "to";
    area: CardArea;
    /** The nearest point of the route. */
    next: Point;
    side: Side;
    point: Point;
    /** The number of the lane beside the outermost card. */
    lane: number;
}

interface ArrowLine {
    edge: DrawnArrow;
    route: Route;
    start: ArrowEnd;
    end: ArrowEnd;
}

const svgTag = "http://www.w3.org/2000/svg";

function element<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, className: string, ...children: (Node | string)[]): HTMLElementTagNameMap[Tag] {
    const e = document.createElement(tag);
    e.className = className;
    e.append(...children);
    return e;
}

// The text without the paths of modules before its names, as "Full" for
// "light/battery/Full". Text in quotes stays.
export function withoutModulePaths(text: string): string {
    return text.replace(/"[^"]*"|(?:[\p{L}_$][\p{L}\p{N}_$'\u2019]*\/)+(?=[\p{L}_$])/gu, part => part.startsWith('"') ? part : "");
}

// The lines of a box as its kind, title, notes and values.
function contentOf(box: Box): BoxContent {
    const values = new Map<string, string>(), notes: string[] = [], lines = box.lines.map(withoutModulePaths);
    for (const line of lines.slice(box.titleLine + 1)) {
        const at = line.indexOf(": ");
        if (at > 0)
            values.set(line.slice(0, at), line.slice(at + 2));
        else
            notes.push(line.replace(/^\((.*)\)$/, "$1"));
    }
    return { kind: lines.slice(0, box.titleLine).join(" "), title: lines[box.titleLine] || box.atom, notes, values };
}

function allBoxes(boxes: Box[]): Box[] {
    return boxes.flatMap(box => [box, ...allBoxes(box.parts)]);
}

// The value of a line as the server writes a change, or null.
function changeOf(value: string): ValueChange | null {
    const at = value.indexOf(" \u2192 ");
    return at < 0 ? null : { before: value.slice(0, at), after: value.slice(at + 3) };
}

// The values that differ, by name. Without values before, only those that the
// server writes as a change.
function changedValues(valuesBefore: Map<string, string> = new Map(), valuesAfter: Map<string, string>): Map<string, ValueChange> {
    const changed = new Map<string, ValueChange>();
    for (const [name, value] of valuesAfter) {
        const before = valuesBefore.get(name) ?? value;
        const change = changeOf(value) || { before: before, after: value };
        if (change.before !== change.after)
            changed.set(name, change);
    }
    return changed;
}

// The colour of the card of a box: its border, or its inside when the border is black.
function cardColor({ border, fill }: Box): string {
    return border === "#000000" ? fill : border;
}

function isGray(color: string): boolean {
    return ["#ffffff", "#000000", "#5e5e5e"].includes(color);
}

function valueElement(value: string, change: ValueChange | undefined): HTMLElement {
    if (!change)
        return element("span", "value", value);
    return element("span", "value", element("span", "old", change.before), " \u2192 ", element("b", "", change.after));
}

// The title of a graph. Its list scrolls, so the graph does not get its events.
function paneTitle(title: string, tooltip: string | undefined, details: HTMLElement | undefined): HTMLElement {
    const text = element("span", "", title);
    text.title = tooltip || "";
    const div = element("div", "pane-title", text, ...(details ? [details] : []));
    for (const type of ["wheel", "dblclick", "pointerdown"])
        div.addEventListener(type, ev => ev.stopPropagation(), { passive: true });
    return div;
}

// The names that the table of a step can have for an atom: "Light0" for
// "lamp/Light$0" and, when it is the only one, "Light".
function tableNames(atom: string): string[] {
    const name = atom.slice(atom.lastIndexOf("/") + 1);
    return [name.replace("$", ""), name.replace(/\$\d+$/, "")];
}

// The label of the sets of an atom as one label for each set, in the colour of
// the change when the atom gets into the set or leaves it.
function noteElements(notes: string[], sets: StepChange["sets"]): HTMLElement[] {
    return notes.flatMap(note => note.split(", ")).map(set => element("span", "card-note " + (sets.get(set) || ""), set));
}

const noChange: StepChange = { kind: "", sets: new Map() };

export class VizCards {
    /** Whether the graphs get the size of the window when they are shown. */
    isFitted = true;
    /** Gets the names that the table can have for the atom that the mouse points at. */
    onPoint: (names: string[]) => void = () => {};
    private readonly opened = new Set<string>();
    private readonly moved = new Map<string, Point>();
    private view = { x: 0, y: 0, scale: 1 };
    private graphs: GraphState[] = [];
    private panes: Pane[] = [];
    private stepChanges = new Map<string, StepChange>();
    private changes = new Map<string, Map<string, ValueChange>>();
    private edges = new Map<string, DrawnArrow>();
    private places: Layout | undefined;

    constructor(private readonly container: HTMLElement) {
        new ResizeObserver(() => { if (this.isFitted) this.fit(); }).observe(container);
    }

    // graphs: {title, tooltip, details, graph} for each state shown, in which
    // details is an element for next to the title, or an error for the graph.
    // stepChanges: {kind, sets} for the name of each atom of which the table shows
    // changes, in which kind is "new", "gone" or "changed", and sets has "added"
    // or "removed" for each set that the atom gets into or leaves.
    // The cards that the user moved go back to their places.
    show(graphs: GraphState[], stepChanges: Map<string, StepChange>): void {
        this.moved.clear();
        this.stepChanges = stepChanges;
        this.showAgain(graphs);
    }

    showChanges(stepChanges: Map<string, StepChange>): void {
        this.stepChanges = stepChanges;
        this.showAgain(this.graphs);
    }

    private stepChangeOf(atom: string): StepChange {
        return tableNames(atom).map(name => this.stepChanges.get(name)).find(change => change) || noChange;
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
        return this.panes.flatMap(pane => [...pane.cards.keys()]).find(atom => tableNames(atom).includes(name));
    }

    private showAgain(graphs: GraphState[]): void {
        this.graphs = graphs;
        this.container.replaceChildren();
        this.panes = graphs.map(state => this.makePane(state));
        this.findChanges();
        for (const pane of this.panes)
            this.makeCards(pane);
        this.layout();
    }

    private makePane({ title, tooltip, details, graph, error }: GraphState): Pane {
        const svg = document.createElementNS(svgTag, "svg");
        const world = element("div", "world", svg), div = element("div", "card-pane", world);
        if (title)
            div.append(paneTitle(title, tooltip, details));
        if (graph === undefined)
            div.append(element("pre", "pane-error", error || ""));
        this.container.append(div);
        const drawn = graph || { boxes: [], edges: [] };
        const boxes = new Map(allBoxes(drawn.boxes).map(box => [box.atom, { box, content: contentOf(box) }]));
        const pane: Pane = { div, world, svg, graph: drawn, cards: new Map(), roots: new Map(), boxes };
        this.listen(pane);
        return pane;
    }

    // The names of the values that differ between the two states, by atom.
    private findChanges(): void {
        this.changes = new Map();
        const [first, second] = this.panes;
        for (const [atom, { content }] of second ? second.boxes : []) {
            const changed = changedValues(first.boxes.get(atom)?.content.values, content.values);
            if (changed.size > 0)
                this.changes.set(atom, changed);
        }
    }

    private makeCards(pane: Pane): void {
        for (const box of pane.graph.boxes) {
            const card = this.makeCard(pane, box);
            card.classList.add("root");
            pane.world.append(card);
            pane.roots.set(box.atom, card);
        }
    }

    private makeCard(pane: Pane, box: Box): HTMLElement {
        const { content } = pane.boxes.get(box.atom)!;
        const changed = this.changes.get(box.atom) || new Map<string, ValueChange>(), isAfter = pane === this.panes[1];
        const { kind, sets } = this.stepChangeOf(box.atom), mark = ["new", "gone"].includes(kind) ? [element("span", "mark", kind)] : [];
        const card = element("div", "card " + kind, element("div", "card-title", content.title, ...mark));
        card.style.setProperty("--hue", cardColor(box));
        card.classList.toggle("plain", isGray(cardColor(box)));
        card.dataset.atom = box.atom;
        if (content.kind)
            card.append(element("div", "card-kind", content.kind));
        card.append(...noteElements(content.notes, sets));
        card.append(...this.makeValues(box.atom, content.values, changed, isAfter));
        if (box.parts.length > 0)
            card.append(element("div", box.parts.length > 3 ? "parts wide" : "parts", ...box.parts.map(part => this.makeCard(pane, part))));
        card.addEventListener("mouseover", ev => {
            ev.stopPropagation();
            this.highlight(box.atom);
        });
        card.addEventListener("mouseleave", () => this.highlight(null));
        pane.cards.set(box.atom, card);
        return card;
    }

    // The values that changed, and the others folded when there are many.
    private makeValues(atom: string, values: Map<string, string>, changed: Map<string, ValueChange>, isAfter: boolean): HTMLElement[] {
        const most = 4, shownWhenFolded = 2;
        const names = [...values.keys()], unchanged = names.filter(name => !changed.has(name));
        const isFolded = unchanged.length > most && !this.opened.has(atom);
        const shown = isFolded ? unchanged.slice(0, shownWhenFolded) : unchanged;
        const cells = [...names.filter(name => changed.has(name)), ...shown].flatMap(name =>
            [element("span", "name", name), valueElement(values.get(name)!, isAfter ? changed.get(name) : undefined)]);
        const rows: HTMLElement[] = cells.length > 0 ? [element("div", "values", ...cells)] : [];
        if (unchanged.length > most)
            rows.push(this.foldButton(atom, isFolded ? unchanged.length - shown.length + " more values" : "Fewer values"));
        return rows;
    }

    private foldButton(atom: string, text: string): HTMLElement {
        const button = element("button", "fold", text);
        button.addEventListener("click", () => {
            if (!this.opened.delete(atom))
                this.opened.add(atom);
            this.showAgain(this.graphs);
        });
        return button;
    }

    // The arrows of all panes, by their ends and their relation.
    private collectEdges(): void {
        this.edges = new Map();
        for (const pane of this.panes) {
            const rootOf = (atom: string) => pane.cards.get(atom)!.closest<HTMLElement>(".root")!.dataset.atom!;
            for (const e of pane.graph.edges) {
                const [atFrom, atTo] = e.heads, isBack = atFrom && !atTo;
                const [from, to] = isBack ? [e.to, e.from] : [e.from, e.to];
                const key = JSON.stringify([from, to, e.relation, e.label]);
                const edge: DrawnArrow = this.edges.get(key) || { ...e, key, from, to, isBoth: atFrom && atTo, panes: new Set(),
                                                      ends: { from: rootOf(from), to: rootOf(to) },
                                                      sign: "", labels: new Map(), labelSize: { w: 0, h: 0 } };
                edge.panes.add(pane);
                this.edges.set(key, edge);
            }
        }
    }

    private makeLabels(): void {
        for (const edge of this.edges.values()) {
            const isStep = this.panes.length === 2, isIn = (i: number) => edge.panes.has(this.panes[i]);
            edge.sign = !isStep || (isIn(0) && isIn(1)) ? "" : isIn(1) ? "added" : "removed";
            if (edge.sign && [edge.from, edge.to].some(atom => this.stepChangeOf(atom).kind))
                edge.sign += " in-table";
            edge.labels = new Map([...edge.panes].map((pane): [Pane, HTMLElement] => {
                const label = element("div", "edge-label " + edge.sign, withoutModulePaths(edge.label));
                label.classList.toggle("contradiction", this.isContradiction(edge));
                label.style.setProperty("--hue", edge.color);
                label.hidden = edge.label === "";
                label.dataset.relation = edge.relation;
                pane.world.append(label);
                return [pane, label];
            }));
        }
        // The sizes are read after all labels are made, so that the browser lays them out once.
        for (const edge of this.edges.values()) {
            const label = [...edge.labels.values()][0];
            edge.labelSize = { w: label.offsetWidth, h: label.offsetHeight };
        }
    }

    private isContradiction(edge: DrawnArrow): boolean {
        return edge.isBold && edge.color === "#ff0000";
    }

    private layout(): void {
        this.collectEdges();
        this.makeLabels();
        const sizes = new Map<string, Size>();
        for (const pane of this.panes)
            for (const [atom, card] of pane.roots) {
                const old = sizes.get(atom) || { w: 0, h: 0 };
                sizes.set(atom, { w: Math.max(old.w, card.offsetWidth + 2), h: Math.max(old.h, card.offsetHeight) });
            }
        if (sizes.size === 0)
            return;
        const edges = [...this.edges.values()].filter(e => e.ends.from !== e.ends.to)
            .map(e => ({ key: e.key, from: e.ends.from, to: e.ends.to, labelSize: e.labelSize }));
        const { clientWidth, clientHeight } = this.panes[0].div;
        const { places } = this.places = layoutCards(sizes, edges, clientWidth / Math.max(1, clientHeight));
        for (const [atom, { x, y }] of this.moved)
            if (places.has(atom))
                Object.assign(places.get(atom)!, { x, y });
        this.placeCards();
        if (this.isFitted)
            this.fit({ clientWidth, clientHeight });
        else
            this.applyView();
    }

    // The cards of all panes are placed and measured before the first arrow is
    // drawn, so that the browser does not lay out the page again for each pane.
    private placeCards(): void {
        for (const pane of this.panes)
            for (const [atom, card] of pane.roots) {
                const place = this.placeOf(atom);
                Object.assign(card.style, { left: place.x + "px", top: place.y + "px", width: place.w + "px", minHeight: place.h + "px" });
            }
        const areas = this.panes.map(pane => this.areasOf(pane));
        this.panes.forEach((pane, i) => this.drawEdges(pane, areas[i]));
    }

    // The place that the layout or the user gave to an outermost card.
    private placeOf(atom: string): Area {
        return this.places!.places.get(atom)!;
    }

    // The places of the cards that arrows of the pane reach. Each is measured once.
    private areasOf(pane: Pane): Map<string, CardArea> {
        const drawn = [...this.edges.values()].filter(edge => edge.panes.has(pane));
        const atoms = new Set(drawn.flatMap(edge => [edge.from, edge.to]));
        return new Map([...atoms].map(atom => [atom, this.areaOf(pane, atom)]));
    }

    // The place of a card in its pane, without the zoom.
    private areaOf(pane: Pane, atom: string): CardArea {
        const card = pane.cards.get(atom)!, root = card.closest<HTMLElement>(".root")!, place = this.placeOf(root.dataset.atom!);
        // The layout gave a card that is not inside another one its size.
        if (card === root)
            return { ...place, root: place, isPart: false };
        let x = place.x, y = place.y;
        for (let e = card; e !== root; e = e.offsetParent as HTMLElement) {
            x += e.offsetLeft + e.offsetParent!.clientLeft;
            y += e.offsetTop + e.offsetParent!.clientTop;
        }
        return { x, y, w: card.offsetWidth, h: card.offsetHeight, root: place, isPart: true };
    }

    private drawEdges(pane: Pane, areas: Map<string, CardArea>): void {
        pane.svg.replaceChildren();
        const drawn = [...this.edges.values()].filter(edge => edge.panes.has(pane));
        const isLoop = (edge: DrawnArrow) => !this.places!.routes.has(edge.key);
        const lines = drawn.filter(edge => !isLoop(edge)).map(edge => this.lineOf(edge, areas));
        const ends = lines.flatMap(line => [line.start, line.end]);
        // The ends at each side of a card are spread over that side.
        for (const group of Map.groupBy(ends, end => end.edge[end.which] + end.side).values())
            this.spreadEnds(group);
        // The arrows beside the same outermost card each have their own lane.
        const inside = ends.filter(end => end.area.isPart);
        for (const group of Map.groupBy(inside, end => end.edge.ends[end.which] + end.side).values())
            group.forEach((end, i) => end.lane = i);
        for (const line of lines)
            this.drawLine(pane, line);
        for (const edge of drawn.filter(isLoop))
            this.drawLoop(pane, edge, areas.get(edge.from)!);
    }

    private lineOf(edge: DrawnArrow, areas: Map<string, CardArea>): ArrowLine {
        const route = this.places!.routes.get(edge.key)!, from = areas.get(edge.from)!, to = areas.get(edge.to)!;
        const endOf = (which: ArrowEnd["which"], area: CardArea, next: Point): ArrowEnd =>
            ({ edge, which, area, next, side: this.sideOf(area, which, next), point: next, lane: 0 });
        return { edge, route, start: endOf("from", from, route.points[0]), end: endOf("to", to, route.points.at(-1)!) };
    }

    // The side at which an arrow reaches a card. Arrows to a card inside another
    // one from about above or below come in at the left and go out at the right.
    private sideOf(area: CardArea, which: ArrowEnd["which"], next: Point): Side {
        const { root } = area;
        if (!area.isPart)
            return next.y < area.y + area.h / 2 ? "top" : "bottom";
        const fromMiddle = next.x - (root.x + root.w / 2);
        if (Math.abs(fromMiddle) < root.w / 3)
            return which === "to" ? "left" : "right";
        return fromMiddle < 0 ? "left" : "right";
    }

    private spreadEnds(group: ArrowEnd[]): void {
        const { area, side } = group[0], isSideways = side === "left" || side === "right";
        group.sort((a, b) => isSideways ? a.next.y - b.next.y : a.next.x - b.next.x);
        group.forEach((end, i) => {
            const share = (i + 1) / (group.length + 1);
            if (isSideways)
                end.point = { x: side === "left" ? area.x : area.x + area.w, y: area.y + Math.min(area.h * share, 12 + 14 * i) };
            else {
                // A single arrow goes straight down when it can.
                const wanted = group.length === 1 ? end.next.x : area.x + area.w * share;
                end.point = { x: Math.max(area.x + 14, Math.min(area.x + area.w - 14, wanted)), y: side === "top" ? area.y : area.y + area.h };
            }
        });
    }

    // The way beside the outermost card to an end at a card inside it: the
    // corner above or below the outermost card, and the end's own height.
    private laneOf({ point, side, area, next, lane }: ArrowEnd) {
        const { root } = area, distance = 16 + 9 * lane, isAbove = next.y < root.y + root.h / 2;
        return { x: side === "left" ? root.x - distance : root.x + root.w + distance,
                 corner: isAbove ? root.y - 6 : root.y + root.h + 6, y: point.y, down: isAbove ? 1 : -1, inward: side === "left" ? 1 : -1 };
    }

    // A smooth line through the points, from the start to the end, which
    // passes beside the cards around an end.
    private pathOf(start: ArrowEnd, points: Point[], end: ArrowEnd): string {
        const isSideways = (e: ArrowEnd) => e.side === "left" || e.side === "right", round = 10;
        const stops = [...points];
        let path = `M${start.point.x} ${start.point.y}`, last = start.point;
        if (isSideways(start)) {
            const lane = this.laneOf(start);
            path += `L${lane.x + lane.inward * round} ${lane.y}Q${lane.x} ${lane.y} ${lane.x} ${lane.y - lane.down * round}L${lane.x} ${lane.corner}`;
            last = { x: lane.x, y: lane.corner };
        }
        const lane = isSideways(end) ? this.laneOf(end) : null;
        stops.push(lane ? { x: lane.x, y: lane.corner } : end.point);
        for (const stop of stops) {
            const bend = (stop.y - last.y) / 2;
            path += `C${last.x} ${last.y + bend} ${stop.x} ${stop.y - bend} ${stop.x} ${stop.y}`;
            last = stop;
        }
        if (lane)
            path += `L${lane.x} ${lane.y - lane.down * round}Q${lane.x} ${lane.y} ${lane.x + lane.inward * round} ${lane.y}L${end.point.x} ${end.point.y}`;
        return path;
    }

    // The line of an arrow, with a wide line that is not visible for the mouse.
    private addLine(pane: Pane, edge: DrawnArrow, d: string): void {
        const target = this.addPath(pane, edge, d).cloneNode() as SVGPathElement;
        target.setAttribute("class", "edge-target");
        target.dataset.relation = edge.relation;
        pane.svg.append(target);
    }

    private addPath(pane: Pane, edge: DrawnArrow, d: string): SVGPathElement {
        const path = document.createElementNS(svgTag, "path");
        path.setAttribute("d", d);
        path.setAttribute("class", "edge " + edge.sign + (this.isContradiction(edge) ? " contradiction" : ""));
        path.style.setProperty("--hue", edge.color);
        path.dataset.ends = JSON.stringify([edge.from, edge.to]);
        pane.svg.append(path);
        return path;
    }

    // The head of an arrow at a point, in the direction of the last piece.
    private addHead(pane: Pane, edge: DrawnArrow, end: Pick<ArrowEnd, "side" | "point">): void {
        const angle = { top: 90, bottom: -90, left: 0, right: 180 }[end.side], { x, y } = end.point;
        const head = this.addPath(pane, edge, "M-8 -4.5L0 0L-8 4.5Z");
        head.setAttribute("transform", `translate(${x} ${y}) rotate(${angle})`);
        head.classList.add("head");
    }

    private drawLine(pane: Pane, { edge, route, start, end }: ArrowLine): void {
        this.addLine(pane, edge, this.pathOf(start, route.points, end));
        this.addHead(pane, edge, end);
        if (edge.isBoth)
            this.addHead(pane, edge, start);
        const at = route.points[route.label];
        this.placeLabel(edge.labels.get(pane)!, at, "-50%");
        edge.labels.get(pane)!.dataset.ends = JSON.stringify([edge.from, edge.to]);
    }

    // An arrow from a card to itself or to a card in the same card.
    private drawLoop(pane: Pane, edge: DrawnArrow, from: CardArea): void {
        const x = from.root.x + from.root.w, y = from.y + 16;
        this.addLine(pane, edge, `M${x} ${y}C${x + 26} ${y} ${x + 26} ${y + 22} ${x} ${y + 22}`);
        this.addHead(pane, edge, { side: "right", point: { x: x, y: y + 22 } });
        this.placeLabel(edge.labels.get(pane)!, { x: x + 24, y: y + 11 }, "0");
    }

    private placeLabel(label: HTMLElement, { x, y }: Point, shift: string): void {
        Object.assign(label.style, { left: x + "px", top: y + "px", transform: `translate(${shift}, -50%)` });
    }

    // Shows only the arrows of an atom clearly, in all panes. An atom without
    // arrows, or null, shows everything. The atom itself gets a frame.
    highlight(atom: string | null): void {
        const touching = [...this.edges.values()].filter(edge => edge.from === atom || edge.to === atom);
        const near = new Set(touching.flatMap(edge => [edge.from, edge.to]));
        this.onPoint(atom ? tableNames(atom) : []);
        for (const pane of this.panes) {
            for (const [name, card] of pane.cards)
                card.classList.toggle("pointed", name === atom);
            pane.world.classList.toggle("highlighting", near.size > 0);
            const cards = [...near].map(name => pane.cards.get(name)).filter(card => card !== undefined);
            for (const root of pane.roots.values())
                root.classList.toggle("near", cards.some(card => root.contains(card)));
            for (const e of pane.world.querySelectorAll<HTMLElement | SVGElement>("[data-ends]"))
                e.classList.toggle("near", JSON.parse(e.dataset.ends!).includes(atom));
        }
    }

    // Moves all graphs so that an atom is in the middle, large enough to read.
    goTo(atom: string): void {
        const pane = this.panes.find(p => p.cards.has(atom))!, { x, y, w, h } = this.areaOf(pane, atom);
        const scale = Math.max(0.8, this.view.scale), { clientWidth, clientHeight } = pane.div;
        this.isFitted = false;
        this.view = { scale, x: clientWidth / 2 - (x + w / 2) * scale, y: clientHeight / 2 - (y + h / 2) * scale };
        this.applyView();
    }

    private applyView(): void {
        const { x, y, scale } = this.view;
        for (const pane of this.panes) {
            pane.world.style.transform = `translate(${x}px, ${y}px) scale(${scale})`;
            pane.div.style.backgroundPosition = `${x}px ${y}px`;
        }
    }

    fit(pane: { clientWidth: number, clientHeight: number } | undefined = this.panes[0]?.div): void {
        this.isFitted = true;
        if (!this.places || !pane)
            return;
        const { clientWidth, clientHeight } = pane, { width, height } = this.places;
        const margin = 24, top = 52;
        const scale = Math.min(1.15, (clientWidth - 2 * margin) / width, (clientHeight - top - margin) / height);
        this.view = { scale: Math.max(0.1, scale), x: Math.max(margin, (clientWidth - width * scale) / 2), y: top };
        this.applyView();
    }

    // Zooms by the factor and keeps the point of the pane at its place.
    zoom(factor: number, at?: Point): void {
        if (this.panes.length === 0)
            return;
        const { clientWidth, clientHeight } = this.panes[0].div, point = at || { x: clientWidth / 2, y: clientHeight / 2 };
        const scale = Math.max(0.1, Math.min(4, this.view.scale * factor)), change = scale / this.view.scale;
        this.isFitted = false;
        this.view = { scale, x: point.x - (point.x - this.view.x) * change, y: point.y - (point.y - this.view.y) * change };
        this.applyView();
    }

    private move(dx: number, dy: number): void {
        this.isFitted = false;
        this.view.x += dx;
        this.view.y += dy;
        this.applyView();
    }

    // Dragging moves a card, or all graphs when it begins next to the cards.
    // The wheel moves the graphs, and with Ctrl or Cmd it zooms.
    private listen(pane: Pane): void {
        pane.div.addEventListener("wheel", ev => {
            ev.preventDefault();
            const r = pane.div.getBoundingClientRect();
            if (ev.ctrlKey || ev.metaKey)
                this.zoom(Math.exp(-ev.deltaY / 200), { x: ev.clientX - r.left, y: ev.clientY - r.top });
            else
                this.move(-ev.deltaX, -ev.deltaY);
        }, { passive: false });
        pane.div.addEventListener("dblclick", ev => {
            if (!(ev.target as Element).closest(".card"))
                this.fit();
        });
        pane.div.addEventListener("pointerdown", ev => {
            const isDrag = ev.button === 0 && !ev.ctrlKey && !(ev.target as Element).closest("button");
            if (!isDrag)
                return;
            const root = (ev.target as Element).closest<HTMLElement>(".root");
            const drag = (move: PointerEvent) => {
                if (root)
                    this.moveCard(root.dataset.atom!, move.movementX / this.view.scale, move.movementY / this.view.scale);
                else
                    this.move(move.movementX, move.movementY);
            };
            const stop = () => {
                window.removeEventListener("pointermove", drag);
                window.removeEventListener("pointerup", stop);
            };
            window.addEventListener("pointermove", drag);
            window.addEventListener("pointerup", stop);
        });
    }

    private moveCard(atom: string, dx: number, dy: number): void {
        const place = this.placeOf(atom);
        place.x += dx;
        place.y += dy;
        this.moved.set(atom, { x: place.x, y: place.y });
        this.placeCards();
    }
}
