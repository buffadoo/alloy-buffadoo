import { existsSync, realpathSync } from 'fs';
import * as vscode from 'vscode';
import { StepSource, isUnchanged, notesOfLines } from './stepSource';
import { VisualizerRequests } from './visualizerRequests';
import { VisualizerView } from './visualizerView';

function realPath(file: string): string {
    return existsSync(file) ? realpathSync(file) : file;
}

/** Marks in the editor the predicates that name the shown step, with the values at the step after their lines. */
export class StepHighlight {
    private readonly predicateLines = vscode.window.createTextEditorDecorationType({
        isWholeLine: true,
        backgroundColor: new vscode.ThemeColor('editor.wordHighlightBackground'),
        overviewRulerColor: new vscode.ThemeColor('editorOverviewRuler.wordHighlightForeground')
    });
    private readonly values = vscode.window.createTextEditorDecorationType({
        after: { color: new vscode.ThemeColor('editorCodeLens.foreground'), margin: '0 0 0 3em', fontStyle: 'italic' }
    });
    private sources: StepSource[] = [];
    private shownStep = '';
    private requestCount = 0;

    constructor(private readonly requests: VisualizerRequests) {
        vscode.window.onDidChangeVisibleTextEditors(() => this.mark());
        vscode.workspace.onDidChangeTextDocument(() => {
            if (this.sources.length > 0)
                this.mark();
        });
    }

    /** Marks the step of the view, and scrolls to it when another step or instance was shown before. */
    async show({ id, file, variables }: VisualizerView): Promise<void> {
        const request = ++this.requestCount;
        if (!variables)
            return this.clear();
        const answer = await this.requests.export({ id, export: 'stepSources' });
        if (request !== this.requestCount)
            return;
        this.sources = answer?.sources ?? [];
        const step = `${file} ${variables.before}`, isOtherStep = step !== this.shownStep;
        this.shownStep = step;
        if (isOtherStep && this.sources.length > 0)
            await this.reveal(this.sources[0]);
        this.mark();
    }

    /** Moves the cursor to the first predicate of the step that the server shows now. */
    async openSource(id: number): Promise<void> {
        const answer = await this.requests.export({ id, export: 'stepSources' }), source = answer?.sources?.[0];
        if (!source || !existsSync(source.file)) {
            vscode.window.setStatusBarMessage('This step has no predicate in the model.', 5000);
            return;
        }
        const present = this.editorsOf(source)[0], viewColumn = (present ?? this.modelEditor())?.viewColumn ?? vscode.ViewColumn.One;
        const editor = await vscode.window.showTextDocument(present?.document.uri ?? vscode.Uri.file(source.file), { viewColumn });
        if (!isUnchanged(source, editor.document.getText())) {
            vscode.window.setStatusBarMessage('The predicate has changed after the command was run.', 5000);
            return;
        }
        const { start } = this.rangeOf(source);
        editor.selection = new vscode.Selection(start, start);
        editor.revealRange(this.rangeOf(source), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
    }

    clear(): void {
        this.requestCount++;
        this.sources = [];
        this.shownStep = '';
        this.mark();
    }

    private async reveal(source: StepSource): Promise<void> {
        const editor = this.editorsOf(source)[0] ?? await this.openBesideModel(source.file);
        if (!editor || !isUnchanged(source, editor.document.getText()))
            return;
        editor.revealRange(this.rangeOf(source), vscode.TextEditorRevealType.InCenterIfOutsideViewport);
    }

    /** Opens the file, such as one that the model opens, in the place of a model that is visible. */
    private async openBesideModel(file: string): Promise<vscode.TextEditor | undefined> {
        const model = this.modelEditor();
        if (!model || !existsSync(file))
            return undefined;
        return vscode.window.showTextDocument(vscode.Uri.file(file), { viewColumn: model.viewColumn, preserveFocus: true, preview: true });
    }

    private modelEditor(): vscode.TextEditor | undefined {
        return vscode.window.visibleTextEditors.find(({ document }) => document.languageId === 'alloy');
    }

    private editorsOf({ file }: StepSource): vscode.TextEditor[] {
        return vscode.window.visibleTextEditors.filter(({ document }) =>
            document.uri.scheme === 'file' && realPath(document.uri.fsPath) === realPath(file));
    }

    private rangeOf({ firstLine, text }: StepSource): vscode.Range {
        return new vscode.Range(firstLine - 1, 0, firstLine - 2 + text.split('\n').length, 0);
    }

    private mark(): void {
        for (const editor of vscode.window.visibleTextEditors) {
            const text = editor.document.getText();
            const sources = this.sources.filter(source => this.editorsOf(source).includes(editor) && isUnchanged(source, text));
            editor.setDecorations(this.predicateLines, sources.map(source => this.rangeOf(source)));
            editor.setDecorations(this.values, sources.flatMap(source => [...notesOfLines(source)].map(([line, notes]) => ({
                range: editor.document.lineAt(line).range,
                hoverMessage: new vscode.MarkdownString().appendCodeblock(notes.join('\n'), 'alloy'),
                renderOptions: { after: { contentText: notes.join(', ') } }
            }))));
        }
    }
}
