import { ChangesTable } from "./ChangesTable";
import { element, elementById, targetOf, textSpan } from "./Elements";
import { FoldedParts } from "./FoldedParts";
import type { GraphLinks } from "./GraphLinks";
import type { JavaStates } from "./JavaStates";
import { LastingValuesTable } from "./LastingValuesTable";
import { isModern } from "./Look";
import type { RunResults } from "./RunResults";
import type { ShownInstance } from "./ShownInstance";
import type { StepChanges } from "./StepChanges";
import { stepNames } from "./StepPredicates";
import { endText, isEndOfTrace, lastStateOf, stepCount } from "./TraceSteps";
import type { OpenedParts } from "./VariableTree";
import type { Trace } from "./View";
import type { VizCards } from "./VizCards";

/**
 * The trace at the left. In the modern look the entries of the column are the
 * steps, each with its number and its names, the selected one with what it
 * changes, and what the trace does after the last step. The graphs at the right
 * show the states before and after the step.
 */
export class StepsColumn {
    private readonly column = elementById("states");
    private readonly window = elementById("window");
    private readonly changes: ChangesTable;
    private readonly lastingValues: LastingValuesTable;
    private readonly foldedParts = new FoldedParts(() => this.show(this.instance.trace));
    /** The width that the page gave the column. The user can set another one. */
    private widthOfPage = "";

    constructor(private readonly instance: ShownInstance, cards: VizCards, links: GraphLinks, stepChanges: StepChanges,
                openedParts: OpenedParts, private readonly javaStates: JavaStates, private readonly results: RunResults) {
        const onFold = () => this.widen();
        this.changes = new ChangesTable(instance, cards, links, stepChanges, openedParts, this.foldedParts, onFold);
        this.lastingValues = new LastingValuesTable(instance, links, openedParts, onFold);
        // The first click makes the entries again, so the column gets the double click.
        this.column.addEventListener("dblclick", event => {
            if (!targetOf(event).closest("button"))
                this.openSource();
        });
        this.column.addEventListener("mousedown", event => {
            if (event.detail > 1 && isModern())
                event.preventDefault();
        });
    }

    // Goes to the predicate of the shown step in the model.
    private openSource(): void {
        if (isModern())
            this.instance.post("openStepSource", {});
    }

    show(trace: Trace | null): void {
        // The Sequence view has a diagram of all steps itself.
        const isShown = trace !== null && this.instance.view?.mode !== "sequence";
        this.column.style.display = isShown ? "block" : "none";
        const scroll = this.column.scrollTop;
        this.column.textContent = "";
        if (!trace)
            return;
        this.column.append(...(isModern() ? this.entriesOf(trace) : this.javaStates.of(trace)));
        this.widen();
        this.column.scrollTop = scroll;
        for (const shown of [...this.column.querySelectorAll(".shown")].reverse())
            shown.scrollIntoView({ block: "nearest" });
    }

    // Makes the column wide enough for the names in the table, up to half of
    // the space for the instance and unless the user has set its width.
    private widen(): void {
        const table = this.column.querySelector(".changes");
        const missing = table ? table.scrollWidth - table.parentElement!.clientWidth + 20 : 0;
        if (missing <= 0 || this.column.style.width !== this.widthOfPage)
            return;
        const width = Math.min(this.column.offsetWidth + missing, Math.floor(this.window.clientWidth / 2));
        this.widthOfPage = this.column.style.width = width + "px";
    }

    private entriesOf(trace: Trace): HTMLElement[] {
        const steps = Array.from({ length: stepCount(trace) }, (_, before) => this.stepEntry(trace, before));
        return [...steps, this.endEntry(trace)];
    }

    private stepEntry(trace: Trace, before: number): HTMLElement {
        const isShown = trace.before === before, isLast = before === lastStateOf(trace);
        const changes = isShown && !isLast ? this.changes.ofStep(trace, before + 1) : [];
        const entry = this.entry(String(before + 1), "numbered", [...stepNames(trace, before, isShown ? this.foldedParts : undefined), ...this.noteOfForbiddenStep(before), ...changes]);
        entry.classList.toggle("shown", isShown);
        entry.addEventListener("click", () => this.instance.showStep(before));
        return entry;
    }

    private noteOfForbiddenStep(before: number): HTMLElement[] {
        const step = this.results.shownCommand?.forbiddenStep;
        return step?.before === before ? [element("div", "forbidden", step.predicate + " does not allow this step")] : [];
    }

    private endEntry(trace: Trace): HTMLElement {
        const last = lastStateOf(trace), entry = this.entry("End", "end", [textSpan(endText(trace), "unnamed")]);
        if (isEndOfTrace(trace, last)) {
            entry.classList.toggle("shown", trace.before === last);
            entry.append(...this.lastingValues.of(trace));
            entry.addEventListener("click", () => this.instance.showStep(last));
        }
        return entry;
    }

    private entry(label: string, className: string, rows: HTMLElement[]): HTMLElement {
        const div = document.createElement("div");
        div.className = "step " + className;
        div.append(textSpan(label, "label"), ...rows);
        return div;
    }
}
