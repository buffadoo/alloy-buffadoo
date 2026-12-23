import { mkdtemp, readFile, writeFile } from 'fs/promises';
import { tmpdir } from 'os';
import * as path from 'path';
import { VisualizerRequests } from './visualizerRequests';
import { VisualizerView } from './visualizerView';

/**
 * What the page needs to copy an instance: its file, which has all states, and
 * the view with the graphs. The server makes the graphs only for the view of
 * the graphs, so another view is left for a moment, which the page does not show.
 */
export class InstanceContent {
    private imageFolder: string | undefined;
    private copyCount = 0;
    private onGraphs: ((view: VisualizerView) => void) | undefined;

    constructor(private readonly requests: VisualizerRequests) { }

    async read(view: VisualizerView): Promise<{ xml: string, view: VisualizerView, imageStart: string }> {
        const xml = await readFile(view.file, 'utf8');
        this.imageFolder ??= await mkdtemp(path.join(tmpdir(), 'alloy-graphs-'));
        const imageStart = path.join(this.imageFolder, `copy${++this.copyCount}-graph`);
        return { xml, imageStart, view: view.mode === 'viz' ? view : await this.withGraphs(view) };
    }

    /** Writes the images of a copy, given as addresses with their data, to the files that the copy names. */
    async saveImages({ imageStart, images }: { imageStart: string, images: string[] }): Promise<void> {
        await Promise.all(images.map((image, place) =>
            writeFile(`${imageStart}${place + 1}.png`, Buffer.from(image.slice(image.indexOf(',') + 1), 'base64'))));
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
