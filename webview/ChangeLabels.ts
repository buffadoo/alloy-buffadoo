import { element } from "./Elements";
import type { ChangeLine } from "./SequenceColumns";

/** The labels below the arrows of the diagram, with what the steps change. A long label is folded until a double click opens it, and then shows a change at each end of the arrow. */
export class ChangeLabels {
    private static readonly mostLines = 3;
    private static readonly linesWhenFolded = 2;
    private static readonly lineHeight = 16;
    private readonly openedSteps = new Set<number>();

    foldAll(): void {
        this.openedSteps.clear();
    }

    /** The label of a step, with its lines. */
    labelOf(step: number, changes: ChangeLine[]): HTMLElement {
        const isLong = changes.length > ChangeLabels.mostLines, lines = changes.map(({ text }) => element("div", "", text));
        if (isLong) {
            const mainFirst = [true, false].flatMap(isMain => lines.filter((_, i) => changes[i].isFirstAtEnd === isMain));
            mainFirst.slice(ChangeLabels.linesWhenFolded).forEach(line => line.classList.add("extra"));
            lines.push(element("div", "more", changes.length - ChangeLabels.linesWhenFolded + " more changes"));
        }
        const label = element("div", "step-change", ...lines);
        label.dataset.step = String(step);
        label.classList.toggle("long", isLong);
        label.classList.toggle("open", this.openedSteps.has(step));
        return label;
    }

    /** Gives the rows of the steps, which the page has, the height for their labels. */
    fitRows(rows: HTMLElement[]): void {
        const labels = rows.map(row => row.querySelector<HTMLElement>(".step-change"));
        const sizes = labels.map(label => label && { height: label.offsetHeight, canChange: this.canChange(label) });
        rows.forEach((row, i) => {
            row.style.setProperty("--lines", String(Math.max(1, Math.round((sizes[i]?.height ?? 0) / ChangeLabels.lineHeight))));
            if (labels[i])
                labels[i].title = this.tooltipOf(labels[i], sizes[i]!.canChange);
        });
    }

    /** Opens or folds the label at a place in the window. Returns false when there is none, or when it has nothing more to show. */
    toggleAt(x: number, y: number): boolean {
        const label = document.elementFromPoint(x, y)?.closest<HTMLElement>(".step-change");
        if (!label || !this.canChange(label))
            return false;
        const isOpen = label.classList.toggle("open"), step = Number(label.dataset.step);
        if (isOpen)
            this.openedSteps.add(step);
        else
            this.openedSteps.delete(step);
        this.fitRows([label.closest<HTMLElement>(".sequence-step")!]);
        return true;
    }

    private canChange(label: HTMLElement): boolean {
        return label.matches(".long, .open") || Array.from(label.children).some(line => line.scrollWidth > line.clientWidth);
    }

    private tooltipOf(label: HTMLElement, canChange: boolean): string {
        const texts = Array.from(label.querySelectorAll("div:not(.more)"), ({ textContent }) => textContent);
        const action = label.classList.contains("open") ? "Double-click to show less." : "Double-click to show all.";
        return [...texts, ...(canChange ? [action] : [])].join("\n");
    }
}
