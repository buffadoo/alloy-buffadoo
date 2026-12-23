import { elementById, textSpan } from "./Elements";
import type { ShownInstance } from "./ShownInstance";
import type { EvaluatorContent } from "./View";

/**
 * The evaluator panel of VizGUI, Java's OurConsole: the paragraphs of
 * its text with their indent and styles, then the divider and the
 * input area, where Enter evaluates the input and UP and DOWN recall
 * old inputs.
 */
export class EvaluatorPanel {
    private static readonly actionOfKey: { [key: string]: string | undefined } =
        { Enter: "evaluate", ArrowUp: "evaluatorUp", ArrowDown: "evaluatorDown" };
    private readonly panel = elementById("evaluatorPanel");
    private readonly text = elementById("evaluatorText");
    private readonly input = document.createElement("input");
    /** The number of times that the server changed the input, as far as the page shows it. */
    private inputChanges: number | null = null;

    constructor(instance: ShownInstance) {
        this.input.id = "evaluatorInput";
        this.input.type = "text";
        this.input.spellcheck = false;
        this.input.addEventListener("keydown", ev => {
            const action = EvaluatorPanel.actionOfKey[ev.key], hasModifier = [ev.ctrlKey, ev.metaKey, ev.altKey].includes(true);
            if (!action || hasModifier)
                return;
            ev.preventDefault();
            instance.sendAction({ action, text: this.input.value });
        });
    }

    show(content: EvaluatorContent | null): void {
        const isOpening = this.panel.style.display !== "flex";
        this.panel.style.display = content ? "flex" : "none";
        if (!content) {
            this.inputChanges = null;
            return;
        }
        const count = this.text.querySelectorAll("div").length;
        this.text.replaceChildren(...content.paragraphs.map(paragraph => this.paragraphDiv(paragraph)), document.createElement("hr"), this.input);
        if (this.inputChanges !== content.inputChanges) {
            this.input.value = content.input;
            this.inputChanges = content.inputChanges;
        }
        if (isOpening || content.paragraphs.length !== count)
            this.text.scrollTop = this.text.scrollHeight;
        this.input.focus();
    }

    private paragraphDiv({ indent, runs }: EvaluatorContent["paragraphs"][0]): HTMLElement {
        const div = document.createElement("div");
        div.style.paddingLeft = indent + "px";
        // A newline at the end of a paragraph ends the div.
        div.append(...runs.map(({ style, text }) => textSpan(text.endsWith("\n") ? text.slice(0, -1) : text, style)));
        if (runs.some(({ style }) => style === "mono"))
            div.className = "table";
        if (div.textContent === "")
            div.appendChild(document.createElement("br"));
        return div;
    }
}
