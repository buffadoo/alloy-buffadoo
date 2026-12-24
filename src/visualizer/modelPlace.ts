import { existsSync, realpathSync } from 'fs';
import * as vscode from 'vscode';

function realPath(file: string): string {
    return existsSync(file) ? realpathSync(file) : file;
}

export function isFileOf(uri: vscode.Uri, file: string): boolean {
    return uri.scheme === 'file' && realPath(uri.fsPath) === realPath(file);
}

/** The place of the editor of the model: next to the visualizer, in the same window. */
export class ModelPlace {
    private panel: vscode.WebviewPanel | undefined;
    private panelHasOwnWindow = false;
    /** False after the model had a place next to the panel, so that an editor that the user closes stays closed. */
    private canOpenNewColumn = true;

    usePanel(panel: vscode.WebviewPanel): void {
        this.panel = panel;
        this.panelHasOwnWindow = false;
        this.canOpenNewColumn = true;
    }

    notePanelHasOwnWindow(): void {
        this.panelHasOwnWindow = true;
        this.canOpenNewColumn = true;
    }

    /** Shows the file next to the panel and leaves the focus where it is, unless the user closed its editor. */
    async show(file: string): Promise<vscode.TextEditor | undefined> {
        const column = this.columnOf(file) ?? this.newColumn();
        if (column === undefined || !existsSync(file))
            return undefined;
        this.canOpenNewColumn = false;
        return this.visibleIn(column, file) ?? vscode.window.showTextDocument(vscode.Uri.file(file), { viewColumn: column, preserveFocus: true, preview: true });
    }

    /** Shows the file next to the panel and gives it the focus. */
    open(file: string): Thenable<vscode.TextEditor> {
        return vscode.window.showTextDocument(vscode.Uri.file(file), { viewColumn: this.columnOf(file) ?? vscode.ViewColumn.Beside });
    }

    /** The column that shows the file, or else another model, or else has a tab with the file. */
    private columnOf(file: string): vscode.ViewColumn | undefined {
        const editors = vscode.window.visibleTextEditors.filter(({ viewColumn }) => this.isBesidePanel(viewColumn));
        const editor = editors.find(({ document }) => isFileOf(document.uri, file)) ?? editors.find(({ document }) => document.languageId === 'alloy');
        return editor?.viewColumn ?? vscode.window.tabGroups.all.find(({ viewColumn, tabs }) => this.isBesidePanel(viewColumn) &&
            tabs.some(({ input }) => input instanceof vscode.TabInputText && isFileOf(input.uri, file)))?.viewColumn;
    }

    /** A new column is beside the active one, so only an active panel gets one. */
    private newColumn(): vscode.ViewColumn | undefined {
        if (!this.canOpenNewColumn)
            return undefined;
        return this.panel?.active ? vscode.ViewColumn.Beside : this.columnAfterOwnWindow();
    }

    /**
     * While another program has the focus, VS Code reports a panel in its own window as not active.
     * VS Code adds the column after the last one to the window of that last one.
     */
    private columnAfterOwnWindow(): vscode.ViewColumn | undefined {
        const panelColumn = this.panel?.viewColumn;
        const isLastColumn = panelColumn === vscode.window.tabGroups.all.length;
        return this.panelHasOwnWindow && !vscode.window.state.focused && isLastColumn ? panelColumn + 1 : undefined;
    }

    /** VS Code numbers the columns of its main window first. */
    private isBesidePanel(column: vscode.ViewColumn | undefined): boolean {
        const panelColumn = this.panel?.viewColumn;
        if (column === undefined || panelColumn === undefined)
            return column !== undefined;
        return this.panelHasOwnWindow ? column > panelColumn : column !== panelColumn;
    }

    private visibleIn(column: vscode.ViewColumn, file: string): vscode.TextEditor | undefined {
        return vscode.window.visibleTextEditors.find(({ viewColumn, document }) => viewColumn === column && isFileOf(document.uri, file));
    }
}
