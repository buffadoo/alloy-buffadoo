import { readFile } from 'fs/promises';
import { VisualizerRequests } from './visualizerRequests';
import { VisualizerView } from './visualizerView';

/**
 * What the page needs to copy an instance: its file, which has all states, and
 * the view with the graphs. The server makes the graphs only for the view of
 * the graphs, so another view is left for a moment, which the page does not show.
 */
export class InstanceContent {
    private onGraphs: ((view: VisualizerView) => void) | undefined;

    constructor(private readonly requests: VisualizerRequests) { }

    async read(view: VisualizerView): Promise<{ xml: string, view: VisualizerView }> {
        const xml = await readFile(view.file, 'utf8');
        return { xml, view: view.mode === 'viz' ? view : await this.withGraphs(view) };
    }

    /** Takes a view that the server sends. True when it is only for the copy. */
    take(view: VisualizerView): boolean {
        const { onGraphs } = this;
        if (!onGraphs || view.mode !== 'viz')
            return false;
        this.onGraphs = undefined;
        onGraphs(view);
        return true;
    }

    private async withGraphs({ id, mode }: VisualizerView): Promise<VisualizerView> {
        const graphs = await new Promise<VisualizerView>(resolve => {
            this.onGraphs = resolve;
            this.requests.do({ id, action: 'mode', mode: 'viz' });
        });
        this.requests.do({ id, action: 'mode', mode });
        return graphs;
    }
}
