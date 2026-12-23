import type { TextPane } from "./View";

// A text area of the Txt or Table view, with the highlighted ranges.
export function textArea({ text, wrap, highlights }: TextPane): HTMLElement {
    const pre = document.createElement("pre");
    pre.className = "text";
    pre.style.whiteSpace = wrap ? "pre-wrap" : "pre";
    let at = 0;
    for (const [start, end] of [...highlights].sort((a, b) => a[0] - b[0])) {
        if (end <= at)
            continue;
        const from = Math.max(start, at), mark = document.createElement("mark");
        if (from > at)
            pre.append(text.substring(at, from));
        mark.textContent = text.substring(from, end);
        pre.append(mark);
        at = end;
    }
    pre.append(text.substring(at));
    return pre;
}
