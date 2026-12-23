// The drawings that the server makes as Java's Artist does: the calls of
// Graphics2D, which are made here on a canvas.

type PathSegment = ["M" | "L", number, number] | ["Q", number, number, number, number]
    | ["C", number, number, number, number, number, number] | ["Z"];

/** The arguments of each call. */
interface DrawArguments {
    scale: [x: number, y: number];
    translate: [x: number, y: number];
    color: [hex: string, alpha: number];
    stroke: Stroke;
    font: [isBold: boolean];
    drawLine: [x1: number, y1: number, x2: number, y2: number];
    drawArc: Arc;
    fillArc: Arc;
    draw: [PathSegment[]];
    fill: [PathSegment[]];
    drawString: [text: string, x: number, y: number];
}

// Java's arc: the bounding box, and the start and extent in degrees,
// counterclockwise from three o'clock.
type Arc = [x: number, y: number, w: number, h: number, start: number, extent: number];

// Java's BasicStroke. The cap and the join are its constants.
type Stroke = [width: number, cap: number, join: number, miterLimit: number, dash: number[], dashOffset: number];

export type DrawCommand = { [Name in keyof DrawArguments]: [Name, ...DrawArguments[Name]] }[keyof DrawArguments];

type DrawCalls = { [Name in keyof DrawArguments]: (...values: DrawArguments[Name]) => void };

const lineCaps: CanvasLineCap[] = ["butt", "round", "square"], lineJoins: CanvasLineJoin[] = ["miter", "round", "bevel"];

export function fontOf(isBold: boolean, size = 12): string {
    return (isBold ? "bold " : "") + size + "px \"Lucida Grande\", \"Lucida Sans Unicode\", sans-serif";
}

function addPath(ctx: CanvasRenderingContext2D, segments: PathSegment[]): void {
    ctx.beginPath();
    for (const s of segments) {
        switch (s[0]) {
            case "M": ctx.moveTo(s[1], s[2]); break;
            case "L": ctx.lineTo(s[1], s[2]); break;
            case "Q": ctx.quadraticCurveTo(s[1], s[2], s[3], s[4]); break;
            case "C": ctx.bezierCurveTo(s[1], s[2], s[3], s[4], s[5], s[6]); break;
            default: ctx.closePath();
        }
    }
}

function addArc(ctx: CanvasRenderingContext2D, [x, y, w, h, start, extent]: Arc): void {
    ctx.beginPath();
    const a0 = -start * Math.PI / 180, a1 = -(start + extent) * Math.PI / 180;
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, a0, a1, extent > 0);
}

function setStroke(ctx: CanvasRenderingContext2D, [width, cap, join, miterLimit, dash, dashOffset]: Stroke): void {
    ctx.lineWidth = width;
    ctx.lineCap = lineCaps[cap];
    ctx.lineJoin = lineJoins[join];
    ctx.miterLimit = miterLimit;
    ctx.setLineDash(dash);
    ctx.lineDashOffset = dashOffset;
}

function colorOf(hex: string, alpha: number): string {
    const rgb = parseInt(hex.substring(1), 16);
    return "rgba(" + ((rgb >> 16) & 255) + "," + ((rgb >> 8) & 255) + "," + (rgb & 255) + "," + (alpha / 255) + ")";
}

function drawCallsOn(ctx: CanvasRenderingContext2D, fontSize: number): DrawCalls {
    return {
        scale: (x, y) => ctx.scale(x, y),
        translate: (x, y) => ctx.translate(x, y),
        color: (hex, alpha) => { ctx.fillStyle = ctx.strokeStyle = colorOf(hex, alpha); },
        stroke: (...stroke) => setStroke(ctx, stroke),
        font: isBold => { ctx.font = fontOf(isBold, fontSize); },
        drawLine: (x1, y1, x2, y2) => {
            addPath(ctx, [["M", x1, y1], ["L", x2, y2]]);
            ctx.stroke();
        },
        drawArc: (...arc) => {
            addArc(ctx, arc);
            ctx.stroke();
        },
        fillArc: (...arc) => {
            addArc(ctx, arc);
            ctx.fill();
        },
        draw: segments => {
            addPath(ctx, segments);
            ctx.stroke();
        },
        fill: segments => {
            addPath(ctx, segments);
            ctx.fill();
        },
        drawString: (text, x, y) => ctx.fillText(text, x, y)
    };
}

/** Makes the calls of the commands on the context, with the font size of the drawing. */
export function draw(ctx: CanvasRenderingContext2D, commands: DrawCommand[], fontSize: number): void {
    ctx.fillStyle = ctx.strokeStyle = "#000000";
    ctx.lineWidth = 1;
    ctx.font = fontOf(false, fontSize);
    const calls = drawCallsOn(ctx, fontSize);
    for (const [name, ...values] of commands)
        (calls[name] as ((...values: unknown[]) => void) | undefined)?.(...values);
}

export function contextOf(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
    return canvas.getContext("2d")!;
}

/** Sizes the canvas for the device pixels and returns its context. */
export function sizedContext(canvas: HTMLCanvasElement, width: number, height: number): CanvasRenderingContext2D {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.ceil(width * ratio);
    canvas.height = Math.ceil(height * ratio);
    canvas.style.height = height + "px";
    const ctx = contextOf(canvas);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    return ctx;
}
