import type { ContainmentChoice } from "./ContainmentDrag";
import { element, elementById, textButton } from "./Elements";
import { menuItem, openMenuBelow } from "./Menus";
import { SequenceDiagram } from "./SequenceDiagram";
import { withMainArrows } from "./SequenceMainArrows";
import { SequencePicture } from "./SequencePicture";
import type { ShownInstance } from "./ShownInstance";
import { TlaTraceValues } from "./TlaTraceValues";
import { stepNameText } from "./StepPredicates";
import { isEndOfTrace, stateAfter, stepCount } from "./TraceSteps";
import type { Trace, View } from "./View";
import { withWrittenPlaces } from "./WrittenSequence";

/** The Sequence view: a picture of the shown step beside the diagram of all steps. */
export class SequenceView implements ContainmentChoice {
    private static readonly millisecondsPerStep = 1700;
    private readonly container = elementById("sequence");
    private readonly picture = new SequencePicture(this.container, this);
    private readonly diagram: SequenceDiagram;
    private timer: number | undefined;
    private shownId: number | undefined;
    /** Whether the diagram has all arrows and all changes of each step. */
    private hasDetails = false;
    private readonly shownStep = element("div", "sequence-shown-step");

    constructor(private readonly instance: ShownInstance) {
        this.diagram = new SequenceDiagram(instance);
        this.container.append(element("div", "sequence-left", this.shownStep, this.picture.div), this.diagram.div,
            element("div", "pane-error", "The model of this trace cannot be read. Run its command again."));
    }

    show({ id, mode, sequence: allArrows, variables: trace }: View): void {
        this.container.classList.toggle("on", mode === "sequence");
        this.container.classList.toggle("unreadable", !allArrows);
        if (!allArrows || !trace)
            return this.stop();
        if (id !== this.shownId) {
            this.stop();
            this.diagram.labels.foldAll();
        }
        this.shownId = id;
        if (this.timer !== undefined)
            this.playFrom(trace);
        const { before, after } = trace, nextOf = (state: number) => stateAfter(trace, state), isEnd = isEndOfTrace(trace, before);
        const sequence = this.hasDetails ? allArrows : withMainArrows(allArrows, nextOf);
        this.shownStep.replaceChildren(element("div", "sequence-number", isEnd ? "At the end" : `Step ${before + 1} of ${stepCount(trace)}`, this.playButton(trace), this.detailsButton(), this.viewFileButton()),
            element("div", "sequence-name", isEnd ? "" : stepNameText(trace, before)));
        this.picture.show(withWrittenPlaces(sequence), { before, after, nextOf, traceValues: trace.isTla ? TlaTraceValues.of(trace) : undefined });
        this.diagram.show(sequence, trace, this.hasDetails);
        // The lines below the name of the step and below the heads of the columns are at the same height.
        this.container.style.setProperty("--heads", this.diagram.headsHeight + "px");
    }

    /** The extension makes the sentence active in the .view file. With several sentences, the user chooses one. */
    contain(sentences: string[], whole: HTMLElement): void {
        const choose = (sentence: string) => this.instance.post("changeViewFile", { sentence });
        if (sentences.length === 1)
            return choose(sentences[0]);
        openMenuBelow(elementById("containmentMenu"), whole, sentences.map(sentence => menuItem(sentence, () => choose(sentence))));
    }

    takeOut(part: string, whole: string): void {
        this.instance.post("changeViewFile", { part, whole });
    }

    private detailsButton(): HTMLElement {
        return textButton(this.hasDetails ? "Hide details" : "Details", "Show all arrows of each step and the values that it changes", () => {
            this.hasDetails = !this.hasDetails;
            this.show(this.instance.view!);
        }, "fold");
    }

    private viewFileButton(): HTMLElement {
        return textButton("Create View File", "Create the .view file of the model, or open the existing one", () =>
            this.instance.post("createViewFile", {}), "fold");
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
