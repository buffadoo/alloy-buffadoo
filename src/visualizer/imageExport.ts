import * as vscode from 'vscode';
import type { ExportSizes } from '../../webview/ExportDialog';
import type { ImageChoice, ImageDrawing, HostToWebviewMessage, PngPixels } from './webviewProtocol';
import { VisualizerRequests, type ExportAnswer } from './visualizerRequests';

/** The PNG parts of an image choice, whose kind the user chose. */
type PngChoice = Extract<ImageChoice, { kind: 'png' }>;

/** Whether the answer of the image dialog has the sizes that the dialog shows. */
function isExportSizes(answer: ExportAnswer): answer is ExportAnswer & ExportSizes {
    return typeof answer.pixelWidth === 'number' && typeof answer.pixelHeight === 'number'
        && typeof answer.width === 'string' && typeof answer.height === 'string'
        && typeof answer.ratio === 'number' && typeof answer.totalWidth === 'number'
        && typeof answer.totalHeight === 'number' && typeof answer.scale === 'number';
}

/** Whether the answer is the drawing that the page renders to a PNG. */
function isImageDrawing(answer: ExportAnswer): answer is ExportAnswer & ImageDrawing {
    return typeof answer.width === 'number' && typeof answer.height === 'number' && Array.isArray(answer.commands);
}

/**
 * "Export to PNG or PDF" of Java Alloy's GraphViewer, with its checks. The
 * server writes a PDF itself. The page draws a PNG and sends the pixels back.
 */
export class ImageExport {
    constructor(
        private readonly requests: VisualizerRequests,
        private readonly postToPage: (message: HostToWebviewMessage) => void
    ) { }

    async openDialog({ id, pane }: { id: number, pane: number }): Promise<void> {
        const answer = await this.requests.export({ id, export: 'imageDialog', pane });
        if (answer && isExportSizes(answer))
            this.postToPage({ method: 'exportDialog', data: { ...answer, id, pane } });
    }

    async exportImage(choice: ImageChoice): Promise<void> {
        const accepted = choice.kind === 'pdf' ? await this.acceptsResolution(choice) : await this.acceptsSize(choice);
        this.postToPage({ method: 'exportDialogDone', data: { close: accepted } });
        if (!accepted)
            return;
        const filters: { [name: string]: string[] } = choice.kind === 'pdf' ? { 'PDF file': ['pdf'] } : { 'PNG file': ['png'] };
        const file = (await vscode.window.showSaveDialog({ filters }))?.fsPath;
        if (file)
            await (choice.kind === 'pdf' ? this.writePdf(choice, file) : this.askPageToDraw(choice, file));
    }

    async writePng({ id, pane, scale, dpi, file, pixels }: PngPixels): Promise<void> {
        const answer = await this.requests.export({ id, export: 'png', pane, scale, dpi, file, pixels });
        if (answer && !answer.message)
            this.postToPage({ method: 'exportDone', data: { dpi } });
    }

    private async writePdf({ id, pane, dpi }: ImageChoice, file: string): Promise<void> {
        const answer = await this.requests.export({ id, export: 'pdf', pane, dpi: Math.trunc(dpi), file });
        if (answer && !answer.message)
            this.postToPage({ method: 'exportDone', data: { dpi } });
    }

    private async askPageToDraw({ id, pane, scale, dpi }: PngChoice, file: string): Promise<void> {
        const drawing = await this.requests.export({ id, export: 'pngDrawing', pane, scale });
        if (drawing && isImageDrawing(drawing))
            this.postToPage({ method: 'renderPng', data: { id, pane, scale, dpi, file, drawing } });
    }

    private async acceptsResolution({ dpi }: ImageChoice): Promise<boolean> {
        if (dpi >= 50 && dpi <= 3000)
            return true;
        await vscode.window.showErrorMessage('The DPI must be between 50 and 3000.', { modal: true });
        return false;
    }

    private async acceptsSize({ widthInPixel = 0, heightInPixel = 0 }: PngChoice): Promise<boolean> {
        if (widthInPixel <= 4000 && heightInPixel <= 4000)
            return true;
        return await vscode.window.showWarningMessage(
            `The image dimension (${widthInPixel}x${heightInPixel}) is very large. Are you sure?`,
            { modal: true }, 'Yes', 'No') === 'Yes';
    }
}
