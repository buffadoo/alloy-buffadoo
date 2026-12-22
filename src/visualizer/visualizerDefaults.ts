import { VisualizerAction, VisualizerView } from './visualizerView';

type Projection = VisualizerView['projection'];

/**
 * The choices that the extension makes for the user when an instance opens:
 * light colours, the sigs of the atoms, only the changes of a step, and the
 * Magic Layout. Each projection choice is made once, so that a later choice
 * of the user stays.
 */
export class VisualizerDefaults {
    private static readonly themeChanges = ['themeText', 'themeSelect', 'themeClick', 'themeValue', 'drawInside'];
    private readonly choicesToMake = new Map<string, (projection: Projection) => boolean | null | undefined>([
        ['lightColors', projection => projection.lightColors],
        ['showSigs', projection => projection.showsSigs],
        ['predicateChangesOnly', projection => projection.predicateChangesOnly],
        ['changesOnly', projection => projection.changesOnly]
    ]);
    private instanceOpened = false;
    private shownInstanceFile = '';
    private showsTrace = false;
    themeSetByUser = false;

    expectInstance(): void {
        this.instanceOpened = true;
    }

    noteActionOfUser(action: string): void {
        if (VisualizerDefaults.themeChanges.includes(action))
            this.themeSetByUser = true;
    }

    /**
     * The action that the server must do before the view is shown. The server
     * answers it with the changed view.
     */
    actionBefore(view: VisualizerView): VisualizerAction | undefined {
        this.showsTrace = typeof view.projection.changesOnly === 'boolean';
        for (const [action, valueIn] of this.choicesToMake) {
            const value = valueIn(view.projection);
            if (typeof value !== 'boolean')
                continue;
            this.choicesToMake.delete(action);
            if (!value)
                return { id: view.id, action, on: true };
        }
        return this.needsMagicLayout(view) ? this.magicLayout(view.id) : undefined;
    }

    /**
     * A projection hides the atoms of a type, which can be those that a step
     * changes, so the graphs of a trace have none until the user chooses one.
     */
    magicLayout(id: number): VisualizerAction {
        return { id, action: 'magicLayout', withoutProjection: this.showsTrace };
    }

    private needsMagicLayout(view: VisualizerView): boolean {
        const isNewInstance = this.instanceOpened && view.file !== this.shownInstanceFile;
        this.instanceOpened = false;
        this.shownInstanceFile = view.file;
        return isNewInstance && !this.themeSetByUser && !view.themeFile;
    }
}
