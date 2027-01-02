import * as vscode from 'vscode';
import { LanguageClient } from 'vscode-languageclient/node';
import { StepSource } from './stepSource';
import { DerivedViewFile, VisualizerAction } from './visualizerView';

/** What the server answers to VizExport. An alert of Java Alloy comes back as "message". */
export interface ExportAnswer {
    message?: string;
    text?: string;
    width?: number;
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

    async export(parameters: { id: number, export: string, [option: string]: unknown }): Promise<ExportAnswer | null> {
        const answer = await this.client.sendRequest<ExportAnswer | null>('VizExport', parameters);
        if (answer?.message)
            await vscode.window.showErrorMessage(answer.message, { modal: true });
        return answer;
    }
}
