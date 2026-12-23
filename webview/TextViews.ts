import { panesWithChangedRows } from "./ChangedRows";
import { elementById, textSpan } from "./Elements";
import { isModern } from "./Look";
import type { ShownInstance } from "./ShownInstance";
import { labelNodes } from "./SwingLabel";
import type { TextPane, TreeRow, View } from "./View";

// A text area of the Txt or Table view, with the highlighted ranges.
function textArea({ text, wrap, highlights }: TextPane): HTMLElement {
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

/** The Txt, Table and Tree views, which take the place of the graphs. */
export class TextViews {
    private readonly container = elementById("views");
    private selectedNode: number | null = null;

    constructor(private readonly instance: ShownInstance) {}

    get count(): number {
        return this.container.childElementCount;
    }

    setVisible(isVisible: boolean): void {
        this.container.style.display = isVisible ? "flex" : "none";
    }

    show(view: View): void {
        const old = this.container.firstElementChild, left = old?.scrollLeft ?? 0, top = old?.scrollTop ?? 0;
        this.container.replaceChildren(...this.viewsOf(view));
        const now = this.container.firstElementChild;
        if (now && old?.className === now.className) {
            now.scrollLeft = left;
            now.scrollTop = top;
        }
    }

    private viewsOf({ mode, textPanes, tree, projection }: View): HTMLElement[] {
        if (mode === "table" && isModern() && projection.changesOnly)
            return panesWithChangedRows(textPanes).map(textArea);
        if (mode === "txt" || mode === "table")
            return textPanes.map(textArea);
        return mode === "tree" && tree ? [this.treeOf(tree)] : [];
    }

    private treeOf(rows: TreeRow[]): HTMLElement {
        const tree = document.createElement("div");
        tree.className = "tree";
        tree.append(...rows.map(row => this.rowOf(tree, row)));
        return tree;
    }

    // A click on the triangle or a double click on a row expands or collapses it.
    private rowOf(tree: HTMLElement, { node, depth, leaf, expanded, text }: TreeRow): HTMLElement {
        const div = document.createElement("div"), label = textSpan("", "label");
        const toggle = textSpan(leaf ? "" : (expanded ? "▾" : "▸"), "toggle");
        const toggleNode = () => this.instance.sendAction({ action: "treeToggle", node });
        div.style.paddingLeft = (16 * (depth - 1)) + "px";
        if (node === this.selectedNode)
            div.className = "selected";
        label.append(...labelNodes(text));
        div.append(toggle, label);
        toggle.addEventListener("click", toggleNode);
        div.addEventListener("click", ev => {
            if (ev.target === toggle)
                return;
            this.selectedNode = node;
            for (const other of tree.children)
                other.classList.remove("selected");
            div.classList.add("selected");
        });
        div.addEventListener("dblclick", () => {
            if (!leaf)
                toggleNode();
        });
        return div;
    }
}
