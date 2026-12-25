import { readFile } from 'fs/promises';
import { realPath } from '../realPath';
import { RunHistory } from '../runs/runHistory';
import { fileOf } from '../runs/runResultsColumn';
import { VisualizerView } from './visualizerView';

/** An instance of a run: its file, which has all states, and the names of its steps. */
export interface CopiedInstanceOfRun {
    link: string;
    xml: string;
    variables: VisualizerView['variables'];
}

/**
 * What the page needs to copy a run: the instances of all its commands. Only
 * the server knows the names of the steps, so it opens each instance for a
 * moment, which the page does not show, and then the shown one again.
 */
export class RunContent {
    private static readonly longestWait = 20000;
    private expectedFile: string | undefined;
    private onView: ((view: VisualizerView) => void) | undefined;

    constructor(private readonly history: RunHistory, private readonly open: (link: string) => void) { }

    async read(runNumber: number, shownLink: string | undefined): Promise<CopiedInstanceOfRun[]> {
        if (this.onView)
            throw new Error('Another run is being copied.');
        const run = this.history.runs.find(({ number }) => number === runNumber), instances: CopiedInstanceOfRun[] = [];
        try {
            for (const link of run ? RunHistory.instanceLinksOf(run) : []) {
                const { variables } = await this.viewOf(link);
                instances.push({ link, variables, xml: await readFile(fileOf(link), 'utf8') });
            }
        } finally {
            this.onView = undefined;
            if (shownLink && instances.length > 0)
                this.open(shownLink);
        }
        return instances;
    }

    /** Takes a view that the server sends. True when it is only for the copy. */
    take(view: VisualizerView): boolean {
        if (!this.onView)
            return false;
        if (realPath(view.file) === this.expectedFile)
            this.onView(view);
        return true;
    }

    private viewOf(link: string): Promise<VisualizerView> {
        return new Promise((resolve, reject) => {
            const timer = setTimeout(() => reject(new Error('The visualizer did not open ' + link)), RunContent.longestWait);
            this.expectedFile = fileOf(link);
            this.onView = view => {
                clearTimeout(timer);
                resolve(view);
            };
            this.open(link);
        });
    }
}
