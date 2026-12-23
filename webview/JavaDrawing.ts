// The drawings that the server makes as Java's Artist does: the calls of
// Graphics2D, which are made here on a canvas.

type PathSegment = ["M" | "L", number, number] | ["Q", number, number, number, number]
    | ["C", number, number, number, number, number, number] | ["Z"];

export type DrawCommand =
    | ["scale" | "translate", number, number]
    | ["color", string, number]
    | ["stroke", number, number, number, number, number[], number]
    | ["font", boolean]
    | ["drawLine", number, number, number, number]
    | ["drawArc" | "fillArc", number, number, number, number, number, number]
    | ["draw" | "fill", PathSegment[]]
    | ["drawString", string, number, number];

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

// Java's arc: the bounding box, and the start and extent in degrees,
// counterclockwise from three o'clock.
function addArc(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, start: number, extent: number): void {
    ctx.beginPath();
    const a0 = -start * Math.PI / 180, a1 = -(start + extent) * Math.PI / 180;
    ctx.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, a0, a1, extent > 0);
}

function colorOf(hex: string, alpha: number): string {
    const rgb = parseInt(hex.substring(1), 16);
    return "rgba(" + ((rgb >> 16) & 255) + "," + ((rgb >> 8) & 255) + "," + (rgb & 255) + "," + (alpha / 255) + ")";
}

/** Makes the calls of the commands on the context, with the font size of the drawing. */
export function draw(ctx: CanvasRenderingContext2D, commands: DrawCommand[], fontSize: number): void {
    ctx.fillStyle = ctx.strokeStyle = "#000000";
    ctx.lineWidth = 1;
    ctx.font = fontOf(false, fontSize);
    for (const c of commands) {
        switch (c[0]) {
            case "scale": ctx.scale(c[1], c[2]); break;
            case "translate": ctx.translate(c[1], c[2]); break;
            case "color": ctx.fillStyle = ctx.strokeStyle = colorOf(c[1], c[2]); break;
            case "stroke":
                ctx.lineWidth = c[1];
                ctx.lineCap = lineCaps[c[2]];
                ctx.lineJoin = lineJoins[c[3]];
                ctx.miterLimit = c[4];
                ctx.setLineDash(c[5]);
                ctx.lineDashOffset = c[6];
                break;
            case "font": ctx.font = fontOf(c[1], fontSize); break;
            case "drawLine":
                ctx.beginPath();
                ctx.moveTo(c[1], c[2]);
                ctx.lineTo(c[3], c[4]);
                ctx.stroke();
                break;
            case "drawArc": addArc(ctx, c[1], c[2], c[3], c[4], c[5], c[6]); ctx.stroke(); break;
            case "fillArc": addArc(ctx, c[1], c[2], c[3], c[4], c[5], c[6]); ctx.fill(); break;
            case "draw": addPath(ctx, c[1]); ctx.stroke(); break;
            case "fill": addPath(ctx, c[1]); ctx.fill(); break;
            case "drawString": ctx.fillText(c[1], c[2], c[3]); break;
        }
    }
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
