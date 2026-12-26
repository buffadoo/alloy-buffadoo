import { existsSync } from 'fs';
import * as vscode from 'vscode';
import { Settings } from '../settings';

/** The links above a TLA+ module that has a configuration file with the same name. */
export class TlaLinks implements vscode.CodeLensProvider {
    provideCodeLenses(document: vscode.TextDocument): vscode.CodeLens[] {
        if (Settings.runLinkPlace !== 'aboveCommand' || !existsSync(document.fileName.replace(/\.tla$/, '.cfg')))
            return [];
        const header = /-{4,}\s*MODULE\b/.exec(document.getText());
        if (!header)
            return [];
        const range = document.lineAt(document.positionAt(header.index)).range;
        return [
            new vscode.CodeLens(range, { title: '$(play) Check', command: 'alloyBuffadoo.checkTlaModel' }),
            new vscode.CodeLens(range, { title: '$(play) Simulate', command: 'alloyBuffadoo.simulateTlaModel' })
        ];
    }
}
