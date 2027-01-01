import type { VisualizerAction, VisualizerView } from './visualizerView';

/** For each relation that the user chose, whether it is drawn inside. */
type Choices = Record<string, boolean>;

/** Where the choices are saved, such as the state of the workspace. */
interface SavedChoices {
    get<T>(name: string): T | undefined;
    update(name: string, value: unknown): PromiseLike<void>;
}

/** The choices of the user about what is drawn inside each other, for each model. */
export class InsideChoices {
    private static readonly savedName = 'drawnInside';
    private model = '';
    private shownFile = '';

    constructor(private readonly saved: SavedChoices) {}

    /** The action that draws a new instance as the user chose for its model before. */
    actionBefore({ id, file, model }: VisualizerView): VisualizerAction | undefined {
        const isShown = file === this.shownFile, relations = this.ofModels[model];
        this.shownFile = file;
        this.model = model;
        return isShown || !relations ? undefined : { id, action: 'drawInside', relations };
    }

    noteActionOfUser({ action, relations }: { action: string, relations?: Choices }): void {
        if (action !== 'drawInside' || !relations || !this.model)
            return;
        const ofModels = this.ofModels;
        void this.saved.update(InsideChoices.savedName, { ...ofModels, [this.model]: { ...ofModels[this.model], ...relations } });
    }

    private get ofModels(): Record<string, Choices> {
        return this.saved.get(InsideChoices.savedName) ?? {};
    }
}
