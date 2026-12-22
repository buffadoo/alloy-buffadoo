import * as vscode from 'vscode';
import { VisualizerRequests } from './visualizerRequests';

export interface ImageChoice {
    id: number;
    pane: number;
    kind: string;
    dpi: number;
    scale: number;
    widthInPixel?: number;
    heightInPixel?: number;
}

export interface ImagePixels {
    id: number;
    pane: number;
    scale: number;
    dpi: number;
    file: string;
    pixels: unknown;
}

/**
 * "Export to PNG or PDF" of Java Alloy's GraphViewer, with its checks. The
 * server writes a PDF itself. The page draws a PNG and sends the pixels back.
 */
export class ImageExport {
    constructor(
        private readonly requests: VisualizerRequests,
        private readonly postToPage: (method: string, data: unknown) => void
    ) { }

    async openDialog({ id, pane }: { id: number, pane: number }): Promise<void> {
        const answer = await this.requests.export({ id, export: 'imageDialog', pane });
        if (answer?.width !== undefined)
            this.postToPage('exportDialog', { ...answer, id, pane });
    }

    async exportImage(choice: ImageChoice): Promise<void> {
        const accepted = choice.kind === 'pdf' ? await this.acceptsResolution(choice) : await this.acceptsSize(choice);
        this.postToPage('exportDialogDone', { close: accepted });
        if (!accepted)
            return;
        const filters: { [name: string]: string[] } = choice.kind === 'pdf' ? { 'PDF file': ['pdf'] } : { 'PNG file': ['png'] };
        const file = (await vscode.window.showSaveDialog({ filters }))?.fsPath;
        if (file)
            await (choice.kind === 'pdf' ? this.writePdf(choice, file) : this.askPageToDraw(choice, file));
    }

    async writePng({ id, pane, scale, dpi, file, pixels }: ImagePixels): Promise<void> {
        const answer = await this.requests.export({ id, export: 'png', pane, scale, dpi, file, pixels });
        if (answer && !answer.message)
            this.postToPage('exportDone', { dpi });
    }

    private async writePdf({ id, pane, dpi }: ImageChoice, file: string): Promise<void> {
        const answer = await this.requests.export({ id, export: 'pdf', pane, dpi: Math.trunc(dpi), file });
        if (answer && !answer.message)
            this.postToPage('exportDone', { dpi });
    }

    private async askPageToDraw({ id, pane, scale, dpi }: ImageChoice, file: string): Promise<void> {
        const drawing = await this.requests.export({ id, export: 'pngDrawing', pane, scale });
        if (drawing?.commands)
            this.postToPage('renderPng', { id, pane, scale, dpi, file, drawing });
    }

    private async acceptsResolution({ dpi }: ImageChoice): Promise<boolean> {
        if (dpi >= 50 && dpi <= 3000)
            return true;
        await vscode.window.showErrorMessage('The DPI must be between 50 and 3000.', { modal: true });
        return false;
    }

    private async acceptsSize({ widthInPixel = 0, heightInPixel = 0 }: ImageChoice): Promise<boolean> {
        if (widthInPixel <= 4000 && heightInPixel <= 4000)
            return true;
        return await vscode.window.showWarningMessage(
            `The image dimension (${widthInPixel}x${heightInPixel}) is very large. Are you sure?`,
            { modal: true }, 'Yes', 'No') === 'Yes';
    }
}
