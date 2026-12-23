import { textSpan } from "./Elements";
import type { ShownInstance } from "./ShownInstance";
import { labelNodes } from "./SwingLabel";
import type { TreeRow } from "./View";

/** The Tree view. The selected row stays selected when the tree is shown again. */
export class TreeView {
    private selectedNode: number | null = null;

    constructor(private readonly instance: ShownInstance) {}

    treeOf(rows: TreeRow[]): HTMLElement {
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
