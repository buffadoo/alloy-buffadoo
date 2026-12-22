import { randomBytes } from 'crypto';
import * as vscode from 'vscode';
import { RunHistory } from './runHistory';

type PageMessage = { action: 'ready' | 'stop' | 'clear' | 'showProblems' } | { action: 'open', link: string };

/** The view in the panel of VS Code that shows the results of the runs. */
export class RunResultsView implements vscode.WebviewViewProvider {
    static readonly viewName = 'alloyBuffadoo.runResults';
    private view: vscode.WebviewView | undefined;
    private updateIsPlanned = false;

    constructor(
        private readonly extensionFolder: vscode.Uri,
        private readonly history: RunHistory,
        private readonly actions: { stop(): void, open(link: string): void }
    ) { }

    resolveWebviewView(view: vscode.WebviewView): void {
        this.view = view;
        const folder = vscode.Uri.joinPath(this.extensionFolder, 'webview');
        view.webview.options = { enableScripts: true, localResourceRoots: [folder] };
        view.webview.onDidReceiveMessage((message: PageMessage) => this.handle(message));
        view.onDidDispose(() => this.view = undefined);
        view.webview.html = this.page(view.webview, folder);
    }

    /** Brings the view to the front and leaves the focus in the editor. */
    async reveal(): Promise<void> {
        if (this.view)
            this.view.show(true);
        else
            await vscode.commands.executeCommand(`${RunResultsView.viewName}.focus`, { preserveFocus: true });
    }

    /** Sends the runs to the page, once for all messages that arrive together. */
    update(): void {
        if (this.updateIsPlanned)
            return;
        this.updateIsPlanned = true;
        setTimeout(() => {
            this.updateIsPlanned = false;
            this.sendRuns();
        }, 30);
    }

    private sendRuns(): void {
        void this.view?.webview.postMessage({ runs: this.history.runs });
    }

    private handle(message: PageMessage): void {
        switch (message.action) {
            case 'ready': this.sendRuns(); break;
            case 'stop': this.actions.stop(); break;
            case 'open': this.actions.open(message.link); break;
            case 'showProblems': void vscode.commands.executeCommand('workbench.actions.view.problems'); break;
            case 'clear':
                this.history.clear();
                this.sendRuns();
        }
    }

    private page(webview: vscode.Webview, folder: vscode.Uri): string {
        const address = (name: string) => webview.asWebviewUri(vscode.Uri.joinPath(folder, name));
        const nonce = randomBytes(16).toString('hex');
        return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src ${webview.cspSource}; script-src 'nonce-${nonce}'">
<link rel="stylesheet" href="${address('RunResults.css')}">
<title>Alloy results</title>
</head>
<body>
<main id="runs" aria-live="polite"></main>
<script nonce="${nonce}" src="${address('RunResults.js')}"></script>
</body>
</html>`;
    }
}
