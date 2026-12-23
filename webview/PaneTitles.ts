import { elementById, textSpan } from "./Elements";
import type { JavaPanes } from "./JavaPanes";
import { isModern } from "./Look";
import type { StepPredicates } from "./StepPredicates";
import { isStepWithoutChange, stateTitles, stepTitle } from "./TraceSteps";
import type { Trace } from "./View";

/** The titles of the graphs of a trace, and above them the predicates of the step. */
export class PaneTitles {
    private readonly titles = elementById("paneTitles");
    private readonly step = elementById("stepPredicates");

    constructor(private readonly panes: JavaPanes, private readonly predicates: StepPredicates) {}

    show(trace: Trace | null, count: number): void {
        const isOne = trace !== null && count === 2 && isStepWithoutChange(trace);
        this.titles.style.display = trace && count === 2 ? "flex" : "none";
        this.step.textContent = "";
        this.panes.hideSecond(isOne);
        if (!trace)
            return;
        const { before, after } = trace;
        this.titles.replaceChildren(...this.titlesOf(trace, isOne));
        const predicates = this.predicates.of(trace, before);
        if (predicates.length > 0)
            this.step.append(isModern() ? stepTitle(trace) : "Step from state " + before + " to state " + after + ":", ...predicates);
    }

    private titlesOf(trace: Trace, isOne: boolean): HTMLElement[] {
        const { before, after } = trace;
        if (isModern())
            return stateTitles(trace).map(({ text, tooltip }) => {
                const span = textSpan(text, "");
                span.title = tooltip;
                return span;
            });
        if (isOne)
            return [textSpan("State " + before + ": nothing changes in this step", "")];
        return [textSpan("Before: state " + before, ""), textSpan("After: state " + after, "")];
    }
}
