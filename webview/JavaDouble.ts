// Java's Double.parseDouble, which throws for text that is not a
// number; here null.
export function parseJavaDouble(text: string): number | null {
    const m = /^[\s\x00-\x20]*[+-]?(NaN|Infinity|(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?[fFdD]?)[\s\x00-\x20]*$/.exec(text);
    return m ? Number(text.trim().replace(/[fFdD]$/, "")) : null;
}

// Java's Double.toString.
export function javaDoubleText(x: number): string {
    if (Number.isNaN(x))
        return "NaN";
    if (!Number.isFinite(x))
        return x > 0 ? "Infinity" : "-Infinity";
    if (x === 0)
        return Object.is(x, -0) ? "-0.0" : "0.0";
    const size = Math.abs(x), withPoint = (text: string) => text.includes(".") ? text : text + ".0";
    if (size >= 1e-3 && size < 1e7)
        return withPoint(String(x));
    const [mantissa, exponent] = x.toExponential().split("e");
    return withPoint(mantissa) + "E" + Number(exponent);
}
