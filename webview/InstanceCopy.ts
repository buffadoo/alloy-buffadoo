import { element, elementById, targetOf } from "./Elements";
import type { Graph, GraphState } from "./Graph";
import { imageBeside, imageOfCards, imageOfDrawing } from "./GraphImage";
import { statesOfFile } from "./InstanceStates";
import { mermaidOf, statesText } from "./InstanceText";
import { isModern } from "./Look";
import type { RunResults } from "./RunResults";
import type { ShownInstance } from "./ShownInstance";
import type { StepChange } from "./AtomChanges";
import { stateTitles, stepTitle } from "./TraceSteps";
import type { View } from "./View";
import { VizCards } from "./VizCards";

/** What the extension sends for a copy: the file of the instance, the view with its graphs, and the start of the names of the image files. */
export type InstanceContent = { error: string } | { xml: string, view: View, imageStart: string, error?: undefined };

/** The graphs of a view as the page shows them. */
interface ShownGraphs {
    cards: VizCards;
    graphsOf(view: View): GraphState[];
    changesOf(view: View): Map<string, StepChange>;
}

interface CopiedGraph {
    title: string;
    graph: Graph | undefined;
    image: string;
}

interface CopiedInstance {
    text: string;
    html: string;
    images: string[];
}

function isInput(target: Element): boolean {
    return target.closest("input, textarea, select") !== null;
}

/**
 * The copy of the shown instance: the command and its result, all states, and
 * the graphs of the shown step. The clipboard gets it as text, as HTML and as a
 * picture of the graphs, of which a program takes what it can. A program
 * can leave out the images of the HTML, so both also have the graphs in the
 * language of Mermaid and the names of files with their images.
 */
export class InstanceCopy {
    private receive: ((content: InstanceContent) => void) | undefined;

    constructor(private readonly instance: ShownInstance, private readonly results: RunResults, private readonly shown: ShownGraphs) {
        // A selected part is copied as usual. Select All selects from the results into the instance.
        document.addEventListener("copy", ev => {
            const selection = getSelection(), isPart = selection && !selection.isCollapsed &&
                !["results", "right"].every(id => selection.containsNode(elementById(id), true));
            if (!isModern() || !instance.view || isPart || isInput(targetOf(ev)))
                return;
            ev.preventDefault();
            void this.copy();
        });
    }

    /** Copies only a picture of the graphs, for a program that does not take text and images together. */
    async copyImage(): Promise<void> {
        const image = this.request().then(async content => {
            if (content.error !== undefined)
                throw new Error(content.error);
            const images = (await this.graphs(content.view)).map(graph => graph.image);
            if (images.length === 0)
                throw new Error("The instance has no graph to copy.");
            return imageBeside(images);
        });
        try {
            await navigator.clipboard.write([new ClipboardItem({ "image/png": image })]);
        } catch (error) {
            this.instance.post("copyFailed", { reason: String(await image.then(() => error, reason => reason)) });
            return;
        }
        this.confirm("copyImage");
    }

    async copy(): Promise<void> {
        const copied = this.request().then(content => this.make(content));
        const blob = (type: string, part: "text" | "html") => copied.then(instance => new Blob([instance[part]], { type }));
        try {
            // The browser allows the write only directly after the click or the key, so it gets the promises.
            await navigator.clipboard.write([new ClipboardItem({ "text/plain": blob("text/plain", "text"), "text/html": blob("text/html", "html"),
                "image/png": copied.then(({ images }) => imageBeside(images)) })]);
        } catch (error) {
            this.instance.post("copyFailed", { reason: String(error), text: await copied.then(({ text }) => text, () => undefined) });
            return;
        }
        this.confirm("copyInstance");
    }

    take(content: InstanceContent): void {
        this.receive?.(content);
        this.receive = undefined;
    }

    private request(): Promise<InstanceContent> {
        return new Promise(resolve => {
            this.receive = resolve;
            this.instance.post("copyInstance");
        });
    }

    private async make(content: InstanceContent): Promise<CopiedInstance> {
        if (content.error !== undefined)
            throw new Error(content.error);
        const { xml, view, imageStart } = content;
        const { variables: trace } = view, states = statesText(statesOfFile(xml), trace), graphs = await this.graphs(view);
        const [title, ...lines] = this.results.textOfShownCommand(), step = trace ? "Shown: " + stepTitle(trace).replace(/:$/, "") : "";
        const about = [...lines, ...(step ? [step] : [])];
        const fileOf = (place: number) => "Image: " + imageStart + (place + 1) + ".png";
        this.instance.post("saveImages", { imageStart, images: graphs.map(({ image }) => image) });
        const text = ["# " + title, about.join("\n"), states, ...graphs.map(({ title: name, graph }, place) =>
            "## " + name + "\n\n" + fileOf(place) + (graph ? "\n\n```mermaid\n" + mermaidOf(graph) + "\n```" : ""))].filter(part => part).join("\n\n") + "\n";
        const page = element("div", "", element("h2", "", title), ...about.map(line => element("p", "", line)), ...graphs.flatMap(({ title: name, image, graph }, place) => {
            const picture = element("img", "");
            picture.src = image;
            picture.alt = name;
            return [element("h3", "", name), picture, element("p", "", fileOf(place)), ...(graph ? [element("pre", "", mermaidOf(graph))] : [])];
        }), element("pre", "", states));
        return { text, html: page.outerHTML, images: graphs.map(({ image }) => image) };
    }

    private async graphs(view: View): Promise<CopiedGraph[]> {
        if (!isModern())
            return view.panes.flatMap((pane, i) => {
                const titles = view.variables ? stateTitles(view.variables) : [];
                return "commands" in pane && pane.width > 0 && (i === 0 || titles.length !== 1) ?
                    [{ title: "Graph" + (titles[i] ? ": " + titles[i].text : ""), graph: pane.graph, image: imageOfDrawing(pane) }] : [];
            });
        if (this.instance.isGraph)
            return this.graphsOf(this.shown.cards, view);
        // The other views have no cards, so they are laid out outside the window.
        const container = element("div", "");
        container.style.cssText = "position: fixed; left: -5000px; top: 0; width: 1600px; height: 900px; display: flex";
        document.body.append(container);
        try {
            const cards = new VizCards(container);
            cards.show(this.shown.graphsOf(view), this.shown.changesOf(view));
            return await this.graphsOf(cards, view);
        } finally {
            container.remove();
        }
    }

    private async graphsOf({ view: { panes, drawing } }: VizCards, view: View): Promise<CopiedGraph[]> {
        const states = this.shown.graphsOf(view), graphs: CopiedGraph[] = [];
        for (const [i, pane] of panes.entries())
            if (drawing && pane.graph.boxes.length > 0)
                graphs.push({ title: "Graph" + (states[i]?.title ? ": " + states[i].title : ""), graph: pane.graph, image: await imageOfCards(pane, drawing) });
        return graphs;
    }

    private confirm(buttonId: "copyInstance" | "copyImage"): void {
        const button = document.getElementById(buttonId), text = buttonId === "copyInstance" ? "Copy" : "Copy image";
        if (!button)
            return;
        button.textContent = "Copied";
        setTimeout(() => { button.textContent = text; }, 1500);
    }
}
