import * as path from 'path';
import * as vscode from 'vscode';
import { PlaceFileView } from './visualizerView';

/**
 * The file beside a model that says what the Sequence view draws inside what, such as
 * Hotel.view for Hotel.als. The server reads it, and its problems are at its lines.
 */
export class PlaceFile {
    private readonly problems = vscode.languages.createDiagnosticCollection('vet-view');
    private model = '';
    private watcher: vscode.FileSystemWatcher | undefined;

    /** Calls draw when the file of the shown model is made, saved or deleted. */
    constructor(private readonly draw: () => void) {}

    noteView(model: string, file: PlaceFileView | null | undefined): void {
        if (model !== this.model)
            this.watch(model);
        this.problems.clear();
        if (file)
            this.problems.set(vscode.Uri.file(file.file), file.problems.map(({ line, text }) =>
                new vscode.Diagnostic(new vscode.Range(line - 1, 0, line - 1, Number.MAX_SAFE_INTEGER), text, vscode.DiagnosticSeverity.Warning)));
    }

    private watch(model: string): void {
        this.model = model;
        this.watcher?.dispose();
        const { dir, name } = path.parse(model);
        this.watcher = vscode.workspace.createFileSystemWatcher(new vscode.RelativePattern(vscode.Uri.file(dir), name + '.view'));
        this.watcher.onDidCreate(this.draw);
        this.watcher.onDidChange(this.draw);
        this.watcher.onDidDelete(this.draw);
    }
}
