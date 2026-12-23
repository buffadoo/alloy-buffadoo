import { ArrowEnd } from "./ArrowEnd";
import type { DrawnArrow } from "./DrawnArrow";
import type { CardArea } from "./GraphPane";
import type { Point, Route } from "./Layout";

const round = 10;

function curve(from: Point, to: Point): string {
    const bend = (to.y - from.y) / 2;
    return `C${from.x} ${from.y + bend} ${to.x} ${to.y - bend} ${to.x} ${to.y}`;
}

/** The line of an arrow along its route. */
export class ArrowLine {
    readonly start: ArrowEnd;
    readonly end: ArrowEnd;

    constructor(readonly arrow: DrawnArrow, private readonly route: Route, areas: Map<string, CardArea>) {
        this.start = new ArrowEnd(arrow, "from", areas.get(arrow.from)!, route.points[0]);
        this.end = new ArrowEnd(arrow, "to", areas.get(arrow.to)!, route.points.at(-1)!);
    }

    get labelPoint(): Point {
        return this.route.points[this.route.label];
    }

    // A smooth line through the points of the route, from the start to the
    // end, which passes beside the cards around an end.
    get path(): string {
        const { start, end } = this, first = start.isSideways ? start.lane.corner : start.point, last = end.isSideways ? end.lane.corner : end.point;
        const stops = [first, ...this.route.points, last], curves = stops.slice(1).map((stop, i) => curve(stops[i], stop));
        return `M${start.point.x} ${start.point.y}` + this.pathFromCard() + curves.join("") + this.pathToCard();
    }

    private pathFromCard(): string {
        if (!this.start.isSideways)
            return "";
        const { corner: { x, y: cornerY }, y, down, inward } = this.start.lane;
        return `L${x + inward * round} ${y}Q${x} ${y} ${x} ${y - down * round}L${x} ${cornerY}`;
    }

    private pathToCard(): string {
        if (!this.end.isSideways)
            return "";
        const { corner: { x }, y, down, inward } = this.end.lane, { point } = this.end;
        return `L${x} ${y - down * round}Q${x} ${y} ${x + inward * round} ${y}L${point.x} ${point.y}`;
    }
}
