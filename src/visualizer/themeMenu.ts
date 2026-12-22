import * as vscode from 'vscode';
import { VisualizerDefaults } from './visualizerDefaults';
import { VisualizerRequests } from './visualizerRequests';

export interface ThemeMenuChoice {
    id: number;
    item: string;
    themeFile: string;
    changedStates: number;
}

/**
 * The Theme menu and the Magic Layout button of Java Alloy's VizGUI, with its
 * questions. The save dialog asks itself whether to replace a file.
 */
export class ThemeMenu {
    private static readonly fileKinds = { '.thm theme files': ['thm'] };

    constructor(private readonly requests: VisualizerRequests, private readonly defaults: VisualizerDefaults) { }

    async choose(choice: ThemeMenuChoice): Promise<void> {
        switch (choice.item) {
            case 'load': return this.load(choice);
            case 'save': await this.save(choice.id, choice.themeFile); break;
            case 'saveAs': await this.save(choice.id, ''); break;
            case 'reset': return this.reset(choice.id);
            case 'magic': return this.applyMagicLayout(choice.id);
        }
    }

    private async load({ id, themeFile, changedStates }: ThemeMenuChoice): Promise<void> {
        if (this.defaults.themeSetByUser && !await this.offerToSave(id, themeFile, changedStates))
            return;
        const files = await vscode.window.showOpenDialog({ filters: ThemeMenu.fileKinds, canSelectMany: false });
        if (!files?.length)
            return;
        this.defaults.themeSetByUser = true;
        this.requests.do({ id, action: 'loadTheme', file: files[0].fsPath });
    }

    /** VizGUI.doLoadTheme asks once for each state whose theme changed. False when the user cancels. */
    private async offerToSave(id: number, themeFile: string, changedStates: number): Promise<boolean> {
        for (let state = 0; state < changedStates; state++) {
            const answer = await vscode.window.showWarningMessage(
                'The current theme has not been saved. Do you want to\ncancel the operation, close the file without saving, or save it and close?',
                { modal: true }, 'Save', "Don't Save");
            if (answer === undefined)
                return false;
            if (answer !== 'Save')
                continue;
            const saved = await this.save(id, themeFile);
            if (saved === undefined)
                return false;
            themeFile = saved;
        }
        return true;
    }

    /** VizGUI.saveThemeFile: an empty file name asks the user for a file. */
    private async save(id: number, file: string): Promise<string | undefined> {
        const target = file || (await vscode.window.showSaveDialog({ filters: ThemeMenu.fileKinds }))?.fsPath;
        if (target)
            this.requests.do({ id, action: 'saveTheme', file: target });
        return target;
    }

    private async reset(id: number): Promise<void> {
        if (!await this.confirmClearing('Are you sure you wish to clear all your customizations?'))
            return;
        this.defaults.themeSetByUser = true;
        this.requests.do({ id, action: 'resetTheme' });
    }

    private async applyMagicLayout(id: number): Promise<void> {
        if (!await this.confirmClearing('This will clear your original customizations. Are you sure?'))
            return;
        this.defaults.themeSetByUser = false;
        this.requests.do(this.defaults.magicLayout(id));
    }

    private async confirmClearing(question: string): Promise<boolean> {
        const yes = 'Yes, clear them';
        return await vscode.window.showWarningMessage(question, { modal: true }, yes, 'No, keep them') === yes;
    }
}
