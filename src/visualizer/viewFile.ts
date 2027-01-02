import { writeFile } from 'fs/promises';
import * as path from 'path';
import * as vscode from 'vscode';
import { DerivedViewFile, ViewFileProblems } from './visualizerView';

/**
 * The file beside a model that defines the containment of the cards in the Sequence view, such
 * as Hotel.view for Hotel.als. The server reads it, and its problems are at its lines.
 */
export class ViewFile {
    private readonly problems = vscode.languages.createDiagnosticCollection('vet-view');
    private model = '';
    private watcher: vscode.FileSystemWatcher | undefined;

    /** Calls draw when the file of the shown model is made, saved or deleted. */
    constructor(private readonly draw: () => void) {}

    noteView(model: string, file: ViewFileProblems | undefined): void {
        if (model !== this.model)
            this.watch(model);
        this.problems.clear();
        if (file?.file)
            this.problems.set(vscode.Uri.file(file.file), file.problems.map(({ line, text }) =>
                new vscode.Diagnostic(new vscode.Range(line - 1, 0, line - 1, Number.MAX_SAFE_INTEGER), text, vscode.DiagnosticSeverity.Warning)));
    }

    /** The path of the file, which is made with the text when there is none. */
    static async create({ file, text }: DerivedViewFile): Promise<string> {
        // The flag makes the writing fail when the file exists, so that it never changes one.
        await writeFile(file, text, { flag: 'wx' }).catch(error => {
            if (error.code !== 'EEXIST')
                throw error;
        });
        return file;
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
