import { panesWithChangedRows } from "./ChangedRows";
import { elementById } from "./Elements";
import { isModern } from "./Look";
import type { ShownInstance } from "./ShownInstance";
import { textArea } from "./TextArea";
import { TreeView } from "./TreeView";
import type { View } from "./View";

/** The Txt, Table and Tree views, which take the place of the graphs. */
export class TextViews {
    private readonly container = elementById("views");
    private readonly treeView: TreeView;

    constructor(instance: ShownInstance) {
        this.treeView = new TreeView(instance);
    }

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
        const showsChangedRows = isModern() && projection.changesOnly;
        switch (mode) {
            case "table": return (showsChangedRows ? panesWithChangedRows(textPanes) : textPanes).map(textArea);
            case "txt": return textPanes.map(textArea);
            case "tree": return tree ? [this.treeView.treeOf(tree)] : [];
            default: return [];
        }
    }
}
