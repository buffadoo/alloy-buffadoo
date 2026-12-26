import * as vscode from 'vscode';
import { Settings } from '../settings';
import { modelFilesOf, modelFilesOfConfiguration } from './tlaModelFiles';

/** The links above a TLA+ module for which the configuration file is known, and above that file. */
export class TlaLinks implements vscode.CodeLensProvider {
    provideCodeLenses(document: vscode.TextDocument): vscode.CodeLens[] {
        const isConfiguration = document.fileName.endsWith('.cfg');
        const files = isConfiguration ? modelFilesOfConfiguration(document.fileName) : modelFilesOf(document.fileName);
        if (Settings.runLinkPlace !== 'aboveCommand' || !files)
            return [];
        const header = (isConfiguration ? /^/ : /-{4,}\s*MODULE\b/).exec(document.getText());
        if (!header)
            return [];
        const range = document.lineAt(document.positionAt(header.index)).range;
        return [
            new vscode.CodeLens(range, { title: '$(play) Check', command: 'vet.tla.checkModel' }),
            new vscode.CodeLens(range, { title: '$(play) Simulate', command: 'vet.tla.simulateModel' })
        ];
    }
}
