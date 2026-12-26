import * as vscode from 'vscode';
import { Settings } from '../settings';
import { modelFilesOf } from './tlaModelFiles';

/** The links above a TLA+ module for which the configuration file is known. */
export class TlaLinks implements vscode.CodeLensProvider {
    provideCodeLenses(document: vscode.TextDocument): vscode.CodeLens[] {
        if (Settings.runLinkPlace !== 'aboveCommand' || !modelFilesOf(document.fileName))
            return [];
        const header = /-{4,}\s*MODULE\b/.exec(document.getText());
        if (!header)
            return [];
        const range = document.lineAt(document.positionAt(header.index)).range;
        return [
            new vscode.CodeLens(range, { title: '$(play) Check', command: 'vet.tla.checkModel' }),
            new vscode.CodeLens(range, { title: '$(play) Simulate', command: 'vet.tla.simulateModel' })
        ];
    }
}
