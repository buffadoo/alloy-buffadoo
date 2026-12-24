import { RequestedInstance } from './requestedInstance';
import { VisualizerAction, VisualizerView } from './visualizerView';

type Projection = VisualizerView['projection'];

/**
 * The choices that the extension makes for the user when an instance opens:
 * light colours, the sigs of the atoms, only the changes of a step, the first
 * step, and the Magic Layout. Each projection choice is made once, so that a later choice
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
    private hasChosenOrder = false;
    private instanceOpened = false;
    private shownInstanceFile = '';
    private shownThemeFile = '';
    private needsMagicLayout = false;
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
     * How the server must open the instance of a link of a result, with all the
     * choices, so that it makes and sends the view once. The modern theme lays
     * out the graphs itself.
     */
    requestedInstance(link: string, isModern: boolean): RequestedInstance {
        const isShown = link === `XML: ${this.shownInstanceFile}`;
        const actions: RequestedInstance['actions'] = [{ action: 'layout', on: !isModern }];
        if (!this.hasChosenOrder)
            actions.push({ action: 'orderedStates', on: true });
        this.hasChosenOrder = true;
        for (const action of this.choicesToMake.keys())
            actions.push({ action, on: true });
        this.choicesToMake.clear();
        if (isShown)
            return { link, actions };
        if (!this.themeSetByUser && !this.shownThemeFile)
            actions.push({ action: 'magicLayout', withoutProjectionOfTrace: true, withEnumerationValues: true });
        return { link, state: 0, actions };
    }

    /**
     * The action that the server must do before the view is shown. The server
     * answers it with the changed view.
     */
    actionBefore(view: VisualizerView): VisualizerAction | undefined {
        this.showsTrace = typeof view.projection.changesOnly === 'boolean';
        this.shownThemeFile = view.themeFile;
        return this.projectionChoice(view) ?? this.firstStep(view) ?? this.neededMagicLayout(view);
    }

    private projectionChoice(view: VisualizerView): VisualizerAction | undefined {
        for (const [action, valueIn] of this.choicesToMake) {
            const value = valueIn(view.projection);
            if (typeof value !== 'boolean')
                continue;
            this.choicesToMake.delete(action);
            if (!value)
                return { id: view.id, action, on: true };
        }
        return undefined;
    }

    /** The server shows the step at which the user left the instance before. */
    private firstStep(view: VisualizerView): VisualizerAction | undefined {
        if (!this.isNewInstance(view))
            return undefined;
        this.needsMagicLayout = !this.themeSetByUser && !view.themeFile;
        return view.variables && view.variables.before > 0 ? { id: view.id, action: 'showState', state: 0 } : undefined;
    }

    private neededMagicLayout(view: VisualizerView): VisualizerAction | undefined {
        if (!this.needsMagicLayout)
            return undefined;
        this.needsMagicLayout = false;
        return this.magicLayout(view.id);
    }

    /**
     * A projection hides the atoms of a type, which can be those that a step
     * changes, so the graphs of a trace have none until the user chooses one.
     */
    magicLayout(id: number): VisualizerAction {
        return { id, action: 'magicLayout', withoutProjection: this.showsTrace, withEnumerationValues: true };
    }

    private isNewInstance(view: VisualizerView): boolean {
        const isNewInstance = this.instanceOpened && view.file !== this.shownInstanceFile;
        this.instanceOpened = false;
        this.shownInstanceFile = view.file;
        return isNewInstance;
    }
}
