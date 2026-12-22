import * as vscode from 'vscode';
import { VisualizerDefaults } from './visualizerDefaults';
import { VisualizerRequests } from './visualizerRequests';

/** The File menu of Java Alloy's VizGUI: Open, Close, and Export To Dot, XML and Predicate. */
export class FileMenu {
    constructor(private readonly requests: VisualizerRequests, private readonly defaults: VisualizerDefaults) { }

    async choose({ id, item }: { id: number, item: string }): Promise<void> {
        switch (item) {
            case 'open': return this.open(id);
            case 'close':
            case 'closeAll': return this.requests.do({ id, action: item });
            case 'predicate': return this.showPredicate(id);
            case 'dot': return this.exportTo(id, item, { '.dot graph files': ['dot'] });
            default: return this.exportTo(id, item, { '.xml XML files': ['xml'] });
        }
    }

    private async open(id: number): Promise<void> {
        const files = await vscode.window.showOpenDialog(
            { canSelectMany: false, filters: { '.xml instance files': ['xml'] } });
        if (!files?.length)
            return;
        this.defaults.expectInstance();
        this.requests.do({ id, action: 'open', file: files[0].fsPath });
    }

    private async showPredicate(id: number): Promise<void> {
        const answer = await this.requests.export({ id, export: 'predicate' });
        if (typeof answer?.text !== 'string')
            return;
        const document = await vscode.workspace.openTextDocument({ content: answer.text, language: 'alloy' });
        await vscode.window.showTextDocument(document, { preview: false });
    }

    private async exportTo(id: number, format: string, filters: { [name: string]: string[] }): Promise<void> {
        const file = await vscode.window.showSaveDialog({ filters });
        if (file)
            await this.requests.export({ id, export: format, file: file.fsPath });
    }
}
