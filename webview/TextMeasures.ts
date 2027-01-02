import { contextOf, fontOf } from "./JavaDrawing";

/** The texts that the server needs measured. */
export interface TextsToMeasure {
    id: number;
    plain: string[];
    bold: string[];
}

export interface MeasuredText {
    text: string;
    width: number;
    height: number;
}

export interface TextMeasures {
    plain: MeasuredText[];
    bold: MeasuredText[];
    maxAscent: number;
    maxAscentAndDescent: number;
    traceFont: { ascent: number, digitWidths: number[] };
    id: number;
}

// The ascent and descent of the font at a size. The canvas gives them
// as whole numbers, so they are measured at 2048 pixels, the units per
// em of Lucida Grande, where they are the font's own values, and
// scaled to the size.
function fontMetrics(ctx: CanvasRenderingContext2D, size: number): { ascent: number, descent: number } {
    ctx.font = fontOf(false, 2048);
    const metrics = ctx.measureText("Hg");
    return { ascent: metrics.fontBoundingBoxAscent * size / 2048, descent: metrics.fontBoundingBoxDescent * size / 2048 };
}

// Java's Font.getStringBounds without fractional metrics: the width is
// the sum of the advances of the characters, each rounded to a whole
// number, and the height is the ascent and descent of the font. The
// trace overview uses FontMetrics.getAscent, which is
// (int) (0.95 + ascent), and FontMetrics.stringWidth, the sum of the
// rounded advances of the digits.
export function measure(texts: TextsToMeasure): TextMeasures {
    const ctx = contextOf(document.createElement("canvas"));
    const { ascent, descent } = fontMetrics(ctx, 12);
    const roundedWidth = (text: string) => Math.round(ctx.measureText(text).width);
    const measureAll = (toMeasure: string[], isBold: boolean) => {
        ctx.font = fontOf(isBold);
        return toMeasure.map(text =>
            ({ text, width: [...text].reduce((sum, ch) => sum + roundedWidth(ch), 0), height: ascent + descent }));
    };
    const plain = measureAll(texts.plain, false), bold = measureAll(texts.bold, true);
    const traceMetrics = fontMetrics(ctx, 13);
    ctx.font = fontOf(false, 13);
    const digitWidths = [..."0123456789"].map(roundedWidth);
    return {
        plain, bold,
        maxAscent: Math.ceil(ascent), maxAscentAndDescent: Math.ceil(ascent) + Math.ceil(descent),
        traceFont: { ascent: Math.floor(0.95 + traceMetrics.ascent), digitWidths },
        id: texts.id
    };
}
