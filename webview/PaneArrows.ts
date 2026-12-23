import { ArrowEnd, type Side } from "./ArrowEnd";
import { ArrowLine } from "./ArrowLine";
import type { DrawnArrow } from "./DrawnArrow";
import { svgElement } from "./Elements";
import type { CardArea, GraphPane } from "./GraphPane";
import type { Layout, Point } from "./Layout";

const headAngles: Record<Side, number> = { top: 90, bottom: -90, left: 0, right: 180 };

function placeLabel(label: HTMLElement, { x, y }: Point, shift: string): void {
    Object.assign(label.style, { left: x + "px", top: y + "px", transform: `translate(${shift}, -50%)` });
}

/** The drawing of the arrows in a pane. */
export class PaneArrows {
    /** The places of the cards that the arrows reach. Each is measured once, before anything is drawn. */
    private readonly areas: Map<string, CardArea>;

    constructor(private readonly pane: GraphPane, private readonly arrows: DrawnArrow[], private readonly layout: Layout) {
        const atoms = new Set(arrows.flatMap(arrow => arrow.atoms));
        this.areas = new Map([...atoms].map(atom => [atom, pane.areaOf(atom, layout.places)]));
    }

    draw(): void {
        this.pane.svg.replaceChildren();
        const { routes } = this.layout, isLoop = ({ key }: DrawnArrow) => !routes.has(key);
        const lines = this.arrows.filter(arrow => !isLoop(arrow)).map(arrow => new ArrowLine(arrow, routes.get(arrow.key)!, this.areas));
        const ends = lines.flatMap(({ start, end }) => [start, end]);
        for (const atSide of Map.groupBy(ends, end => end.cardSide).values())
            ArrowEnd.spread(atSide);
        // The arrows beside the same outermost card each have their own lane.
        for (const atSide of Map.groupBy(ends.filter(end => end.area.isPart), end => end.rootSide).values())
            atSide.forEach((end, i) => end.laneNumber = i);
        lines.forEach(line => this.drawLine(line));
        this.arrows.filter(isLoop).forEach(arrow => this.drawLoop(arrow));
    }

    private drawLine({ arrow, path, start, end, labelPoint }: ArrowLine): void {
        this.addLine(arrow, path);
        for (const { side, point } of arrow.isBoth ? [end, start] : [end])
            this.addHead(arrow, side, point);
        const label = arrow.labels.get(this.pane)!;
        placeLabel(label, labelPoint, "-50%");
        label.dataset.ends = JSON.stringify(arrow.atoms);
    }

    // An arrow from a card to itself or to a card in the same card.
    private drawLoop(arrow: DrawnArrow): void {
        const { root, y: top } = this.areas.get(arrow.from)!, x = root.x + root.w, y = top + 16;
        this.addLine(arrow, `M${x} ${y}C${x + 26} ${y} ${x + 26} ${y + 22} ${x} ${y + 22}`);
        this.addHead(arrow, "right", { x, y: y + 22 });
        placeLabel(arrow.labels.get(this.pane)!, { x: x + 24, y: y + 11 }, "0");
    }

    // The line of an arrow, with a wide line that is not visible for the mouse.
    private addLine(arrow: DrawnArrow, d: string): void {
        const target = this.addPath(arrow, d).cloneNode() as SVGPathElement;
        target.setAttribute("class", "edge-target");
        target.dataset.relation = arrow.relation;
        this.pane.svg.append(target);
    }

    // The head of an arrow at a point, in the direction of the last piece.
    private addHead(arrow: DrawnArrow, side: Side, { x, y }: Point): void {
        const head = this.addPath(arrow, "M-8 -4.5L0 0L-8 4.5Z");
        head.setAttribute("transform", `translate(${x} ${y}) rotate(${headAngles[side]})`);
        head.classList.add("head");
    }

    private addPath(arrow: DrawnArrow, d: string): SVGPathElement {
        const path = svgElement("path");
        path.setAttribute("d", d);
        path.setAttribute("class", "edge " + arrow.sign + (arrow.isContradiction ? " contradiction" : ""));
        path.style.setProperty("--hue", arrow.color);
        path.dataset.ends = JSON.stringify(arrow.atoms);
        this.pane.svg.append(path);
        return path;
    }
}
