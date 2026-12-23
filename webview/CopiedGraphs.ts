import type { StepChange } from "./AtomChanges";
import { element } from "./Elements";
import type { Graph, GraphState } from "./Graph";
import { imageOfCards, imageOfDrawing } from "./GraphImage";
import { isModern } from "./Look";
import type { ShownInstance } from "./ShownInstance";
import { stateTitles } from "./TraceSteps";
import type { View } from "./View";
import { VizCards } from "./VizCards";

/** The graphs of a view as the page shows them. */
export interface ShownGraphs {
    cards: VizCards;
    graphsOf(view: View): GraphState[];
    changesOf(view: View): Map<string, StepChange>;
}

/** A graph with its image as the address of a PNG. */
interface CopiedGraph {
    title: string;
    graph: Graph | undefined;
    image: string;
}

function titleOf(state: string | undefined): string {
    return state ? "Graph: " + state : "Graph";
}

// The graphs as Java draws them. The second one is hidden when both have one title.
function graphsOfDrawings({ panes, variables }: View): CopiedGraph[] {
    const titles = variables ? stateTitles(variables) : [], shown = titles.length === 1 ? panes.slice(0, 1) : panes;
    return shown.flatMap((pane, i) => "commands" in pane && pane.width > 0 ?
        [{ title: titleOf(titles[i]?.text), graph: pane.graph, image: imageOfDrawing(pane) }] : []);
}

/** The graphs of the shown step for a copy of the instance. */
export class CopiedGraphs {
    constructor(private readonly instance: ShownInstance, private readonly shown: ShownGraphs) {}

    async of(view: View): Promise<CopiedGraph[]> {
        if (!isModern())
            return graphsOfDrawings(view);
        return this.instance.isGraph ? this.graphsOn(this.shown.cards, view) : this.graphsOutsideWindow(view);
    }

    // The other views have no cards, so they are laid out outside the window.
    private async graphsOutsideWindow(view: View): Promise<CopiedGraph[]> {
        const container = element("div", "");
        container.style.cssText = "position: fixed; left: -5000px; top: 0; width: 1600px; height: 900px; display: flex";
        document.body.append(container);
        try {
            const cards = new VizCards(container);
            cards.show(this.shown.graphsOf(view), this.shown.changesOf(view));
            return await this.graphsOn(cards, view);
        } finally {
            container.remove();
        }
    }

    private async graphsOn({ view: { panes, drawing } }: VizCards, view: View): Promise<CopiedGraph[]> {
        const states = this.shown.graphsOf(view), graphs: CopiedGraph[] = [];
        for (const [i, pane] of panes.entries())
            if (drawing && pane.graph.boxes.length > 0)
                graphs.push({ title: titleOf(states[i]?.title), graph: pane.graph, image: await imageOfCards(pane, drawing) });
        return graphs;
    }
}
