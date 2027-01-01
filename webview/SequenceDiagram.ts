import { element, textSpan } from "./Elements";
import { SequenceChanges, type ThingChange } from "./SequenceChanges";
import { SequenceColumns } from "./SequenceColumns";
import type { ShownInstance } from "./ShownInstance";
import { stepNameText } from "./StepPredicates";
import { TlaTraceValues } from "./TlaTraceValues";
import { stateAfter, stepCount } from "./TraceSteps";
import type { Sequence, Trace } from "./View";

// The words of a text such as "WaitingBeforeBridge" or "log_index", between which a line can end.
function wordsOf(name: string): (Node | string)[] {
    return name.split(/(?<=[a-z])(?=[A-Z])|(?<=_)/).flatMap(word => [document.createElement("wbr"), word]);
}

/** The steps of a trace below each other, with their arrows between the columns of the things. */
export class SequenceDiagram {
    readonly div = element("div", "sequence-diagram");

    constructor(private readonly instance: ShownInstance) {
        // The first click makes the rows again, so the diagram gets the double click.
        this.div.addEventListener("dblclick", () => instance.post("openStepSource"));
        this.div.addEventListener("mousedown", event => {
            if (event.detail > 1)
                event.preventDefault();
        });
    }

    get headsHeight(): number {
        return this.div.querySelector<HTMLElement>(".sequence-heads")?.offsetHeight ?? 0;
    }

    /** Without details, a step has one line, with at most one arrow. */
    show(sequence: Sequence, trace: Trace, hasDetails: boolean): void {
        this.div.classList.toggle("simple", !hasDetails);
        const columns = new SequenceColumns(sequence, state => stateAfter(trace, state),
            new SequenceChanges(trace.isTla ? TlaTraceValues.of(trace) : undefined), hasDetails), { headings } = columns;
        const steps = Array.from({ length: stepCount(trace) }, (_, step) => this.stepRow(sequence, trace, step, columns));
        const heads = element("div", "sequence-heads", ...headings.map(({ name, group, color }) => {
            const head = element("div", color ? "card" : "card plain", element("div", "card-title", ...wordsOf(name)), ...(group ? [element("div", "card-kind", ...wordsOf(group))] : []));
            head.style.setProperty("--hue", color ?? "");
            return head;
        }));
        const lines = element("div", "sequence-lines", ...headings.map(() => element("div", "")));
        const scroll = this.div.scrollTop, content = element("div", "sequence-content", heads, element("div", "sequence-steps", lines, ...steps));
        content.style.setProperty("--columns", String(headings.length));
        this.div.replaceChildren(content);
        this.div.scrollTop = scroll;
        const shown = steps[trace.before];
        shown?.scrollIntoView({ block: "nearest" });
        shown?.querySelector(".step-name")?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }

    private stepRow(sequence: Sequence, trace: Trace, step: number, columns: SequenceColumns): HTMLElement {
        const arrows = sequence.steps[step], name = stepNameText(trace, step), changes = columns.changesOf(step);
        const row = element("div", "sequence-step", textSpan(String(step + 1), "label"),
            ...(arrows.length > 0 ? arrows.map((arrow, i) => this.arrow(columns.middleOf(arrow.from), columns.middleOf(arrow.to), i === 0 ? name : "", columns.textsOf(step, [arrow.from, arrow.to])))
                : [element("div", "sequence-changes", ...this.ownArrows(columns, step, name))]),
            element("div", "sequence-changes", ...changes.map(change => this.change(columns, change))));
        const lineCounts = Array.from(row.querySelectorAll(".step-change"), ({ childElementCount }) => childElementCount);
        row.style.setProperty("--lines", String(Math.max(1, ...lineCounts)));
        row.title = name + "\nDouble-click to go to it in the model.";
        row.classList.toggle("shown", trace.before === step);
        row.classList.toggle("later", step > trace.before);
        row.addEventListener("click", () => this.instance.showStep(step));
        return row;
    }

    private arrow(from: number, to: number, name: string, changes: string[]): HTMLElement {
        const div = element("div", from < to ? "sequence-arrow" : "sequence-arrow to-left", element("span", "step-name", ...wordsOf(name)), this.changedValues(changes));
        const middle = (from + to) / 2;
        this.setRoom(div, 2 * Math.min(middle, 100 - middle));
        Object.assign(div.style, { marginLeft: Math.min(from, to) + "%", width: Math.abs(from - to) + "%" });
        return div;
    }

    // A step that uses no other thing has an arrow from each thing that it changes back to it.
    private ownArrows(columns: SequenceColumns, step: number, name: string): HTMLElement[] {
        const nameSpan = element("span", "step-name", ...wordsOf(name)), changes = columns.changesOf(step);
        if (changes.length === 0)
            return [element("div", "sequence-own still", nameSpan)];
        return changes.map(({ thing }, i) => {
            const div = element("div", "sequence-own", ...(i === 0 ? [nameSpan] : []), this.changedValues(columns.textsOf(step, [thing])));
            const middle = columns.middleOf(thing);
            div.classList.toggle("at-right", middle > 50);
            this.setRoom(div, Math.max(middle, 100 - middle));
            this.placeInColumn(div, columns, thing);
            return div;
        });
    }

    // What the step changes, which the diagram without details has below the arrow, with a line for each variable.
    private changedValues(changes: string[]): HTMLElement {
        const div = element("div", "step-change", ...changes.map(change => element("div", "", change)));
        div.title = changes.join("\n");
        return div;
    }

    // The width that the name of a step can have, in percents of the width of the steps.
    private setRoom(div: HTMLElement, percents: number): void {
        div.style.setProperty("--room", String(percents / 100));
    }

    private change(columns: SequenceColumns, { thing, texts }: ThingChange): HTMLElement {
        const div = element("div", "sequence-change", ...texts.map(text => element("div", "", ...wordsOf(text))));
        div.title = texts.join("\n");
        this.placeInColumn(div, columns, thing);
        return div;
    }

    private placeInColumn(div: HTMLElement, columns: SequenceColumns, thing: number): void {
        div.style.gridColumn = String(columns.numberOf(thing) + 1);
    }
}
