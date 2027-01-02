import * as vscode from 'vscode';
import { LanguageClient } from 'vscode-languageclient/node';
import { StepSource } from './stepSource';
import { DerivedViewFile, LineEdit, ViewFileChange, VisualizerAction } from './visualizerView';

/** What the server answers to VizExport. An alert of Java Alloy comes back as "message". */
export interface ExportAnswer {
    message?: string;
    text?: string;
    /** The sizes that the server shows in the image dialog; an inch is as Java writes it. */
    width?: number | string;
    height?: number | string;
    pixelWidth?: number;
    pixelHeight?: number;
    ratio?: number;
    totalWidth?: number;
    totalHeight?: number;
    scale?: number;
    commands?: unknown;
    sources?: StepSource[];
}

/** The messages to the visualizer of the language server. */
export class VisualizerRequests {
    constructor(private readonly client: LanguageClient) { }

    do(action: VisualizerAction): void {
        this.notify('VizAction', action);
    }

    notify(method: string, parameters: unknown): void {
        void this.client.sendNotification(method, parameters);
    }

    derivedViewFile(id: number): Promise<DerivedViewFile> {
        return this.client.sendRequest('VizExport', { id, export: 'viewFile' });
    }

    /** The changes that the server finds for the text of a view file. */
    async viewFileEdits(id: number, text: string, change: ViewFileChange): Promise<LineEdit[]> {
        const { edits } = await this.client.sendRequest<{ edits: LineEdit[] }>('VizExport', { id, export: 'viewFileEdits', text, ...change });
        return edits;
    }

    async export(parameters: { id: number, export: string, [option: string]: unknown }): Promise<ExportAnswer | null> {
        const answer = await this.client.sendRequest<ExportAnswer | null>('VizExport', parameters);
        if (answer?.message)
            await vscode.window.showErrorMessage(answer.message, { modal: true });
        return answer;
    }
}
