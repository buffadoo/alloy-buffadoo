import { element, elementById, textButton } from "./Elements";
import { SequenceDiagram } from "./SequenceDiagram";
import { SequencePicture } from "./SequencePicture";
import type { ShownInstance } from "./ShownInstance";
import { TlaTraceValues } from "./TlaTraceValues";
import { isEndOfTrace, stepCount } from "./TraceSteps";
import type { Trace, View } from "./View";

/** The Sequence view: a picture of the shown step beside the diagram of all steps. */
export class SequenceView {
    private static readonly millisecondsPerStep = 1700;
    private readonly container = elementById("sequence");
    private readonly picture = new SequencePicture();
    private readonly diagram: SequenceDiagram;
    private timer: number | undefined;
    private shownId: number | undefined;

    constructor(private readonly instance: ShownInstance) {
        this.diagram = new SequenceDiagram(instance);
        this.container.append(this.picture.div, this.diagram.div,
            element("div", "pane-error", "The model of this trace cannot be read. Run its command again."));
    }

    show({ id, mode, sequence, variables: trace }: View): void {
        this.container.classList.toggle("on", mode === "sequence");
        this.container.classList.toggle("unreadable", !sequence);
        if (!sequence || !trace)
            return this.stop();
        if (id !== this.shownId)
            this.stop();
        this.shownId = id;
        if (this.timer !== undefined)
            this.playFrom(trace);
        const { before, after } = trace, isEnd = isEndOfTrace(trace, before);
        this.picture.show(sequence, { before, after, title: isEnd ? "At the end" : `After step ${before + 1} of ${stepCount(trace)}`,
            tooltip: "The arrows show from where the step takes values", details: this.playButton(trace),
            traceValues: trace.isTla ? TlaTraceValues.of(trace) : undefined });
        this.diagram.show(sequence, trace);
    }

    private playButton(trace: Trace): HTMLElement {
        const isPlaying = this.timer !== undefined;
        const button = textButton(isPlaying ? "Stop" : "Play", isPlaying ? "Stay at this step" : "Show the steps one after the other", () => {
            if (isPlaying) {
                this.stop();
                return this.show(this.instance.view!);
            }
            const isLast = trace.before >= stepCount(trace) - 1;
            this.playFrom(isLast ? undefined : trace);
            this.instance.showStep(isLast ? 0 : trace.before + 1);
        }, "fold");
        button.classList.add("play");
        return button;
    }

    // Shows the next step after a while. Without a trace, only marks that the steps are played.
    private playFrom(trace: Trace | undefined): void {
        this.stop();
        if (trace && trace.before >= stepCount(trace) - 1)
            return;
        this.timer = window.setTimeout(() => {
            const { trace } = this.instance;
            if (trace)
                this.instance.showStep(trace.before + 1);
        }, SequenceView.millisecondsPerStep);
    }

    private stop(): void {
        window.clearTimeout(this.timer);
        this.timer = undefined;
    }
}
