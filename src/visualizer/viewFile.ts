import { writeFile } from 'fs/promises';
import * as path from 'path';
import * as vscode from 'vscode';
import { DerivedViewFile, LineEdit, ViewFileProblems } from './visualizerView';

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

    noteView(model: string, file: ViewFileProblems | null | undefined): void {
        if (model !== this.model)
            this.watch(model);
        this.problems.clear();
        if (file)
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

    /**
     * Makes the changes that editsOf gives for the text in the editor and saves the file. They are
     * one step for undo, and changes that the user did not save stay.
     */
    static async change(file: string, editsOf: (text: string) => Promise<LineEdit[]>): Promise<void> {
        const document = await vscode.workspace.openTextDocument(file), { version } = document, edits = await editsOf(document.getText());
        // The numbers of the lines are those of the text that the server got.
        if (edits.length === 0 || document.version !== version)
            return;
        const change = new vscode.WorkspaceEdit();
        for (const edit of edits)
            ViewFile.add(change, document, edit);
        if (await vscode.workspace.applyEdit(change))
            await document.save();
    }

    private static add(change: vscode.WorkspaceEdit, { uri, lineAt }: vscode.TextDocument, { line, isNew, text }: LineEdit): void {
        if (line === 0)
            change.insert(uri, new vscode.Position(0, 0), text + '\n');
        else if (isNew)
            change.insert(uri, lineAt(line - 1).range.end, '\n' + text);
        else
            change.replace(uri, lineAt(line - 1).range, text);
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
