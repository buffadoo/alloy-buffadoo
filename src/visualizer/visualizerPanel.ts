import * as path from 'path';
import * as vscode from 'vscode';
import { LanguageClient } from 'vscode-languageclient/node';
import { Settings } from '../settings';
import { FileMenu } from './fileMenu';
import { ImageExport } from './imageExport';
import { ThemeMenu } from './themeMenu';
import { VisualizerDefaults } from './visualizerDefaults';
import { VisualizerPage } from './visualizerPage';
import { VisualizerRequests } from './visualizerRequests';
import { VisualizerView } from './visualizerView';

interface PageMessage {
    method: string;
    data: any;
}

/** The panel that shows the visualizer of the C++ language server. */
export class VisualizerPanel {
    private static readonly modeName = 'alloy.vizMode';
    private readonly requests: VisualizerRequests;
    private readonly defaults = new VisualizerDefaults();
    private readonly actionsOfPage: { [method: string]: (data: any) => unknown };
    private panel: vscode.WebviewPanel | undefined;
    private pageIsReady = false;
    /** The messages that make the page show the current view when VS Code loads it again. */
    private viewMessages: PageMessage[] = [];
    /** The visualizer that the panel shows, which the server forgets when the panel closes. */
    private shownId: number | undefined;
    private idWithMode: number | undefined;
    private takesFocus = false;

    constructor(
        client: LanguageClient,
        private readonly page: VisualizerPage,
        private readonly savedChoices: vscode.Memento
    ) {
        this.requests = new VisualizerRequests(client);
        const themeMenu = new ThemeMenu(this.requests, this.defaults);
        const fileMenu = new FileMenu(this.requests, this.defaults);
        const imageExport = new ImageExport(this.requests, (method, data) => this.post({ method, data }));
        this.actionsOfPage = {
            ready: () => this.showAgain(),
            measuredTexts: data => this.requests.notify('MeasuredTexts', data),
            viewerEvent: data => this.requests.notify('ViewerEvent', data),
            closeGraph: data => this.requests.notify('CloseGraph', data),
            vizAction: data => this.doActionOfUser(data),
            themeMenu: data => themeMenu.choose(data),
            fileMenu: data => fileMenu.choose(data),
            exportDialog: data => imageExport.openDialog(data),
            exportImage: data => imageExport.exportImage(data),
            pngPixels: data => imageExport.writePng(data),
            modernTheme: data => Settings.setModernTheme(data.on)
        };
        client.onNotification('alloy/measureTexts', data => this.measureTexts(data));
        client.onNotification('alloy/showViz', data => this.showView(data));
        client.onNotification('alloy/showGraph', data => this.showGraph(data));
        client.onNotification('alloy/closeViz', () => this.close());
    }

    get isShown(): boolean {
        return this.panel !== undefined;
    }

    /** Gives the panel the focus when the instance that the user opens arrives. */
    expectInstance(): void {
        this.defaults.expectInstance();
        this.takesFocus = true;
    }

    applyTheme(): void {
        this.post({ method: 'modernTheme', data: { on: Settings.modernTheme } });
    }

    /** Closes the panel after the server closed its last instance. */
    close(): void {
        this.shownId = undefined;
        this.panel?.dispose();
    }

    private measureTexts(data: { id: number }): void {
        this.openPanel();
        this.shownId = data.id;
        this.keepAndPost({ method: 'measureTexts', data });
    }

    private showView(view: VisualizerView): void {
        const panel = this.openPanel();
        this.shownId = view.id;
        const action = this.defaults.actionBefore(view);
        if (action) {
            this.requests.do(action);
            return;
        }
        if (view.file)
            panel.title = `Alloy Visualizer: ${path.basename(view.file)}`;
        this.restoreMode(view);
        if (this.takesFocus)
            panel.reveal(panel.viewColumn, false);
        this.takesFocus = false;
        this.viewMessages = [];
        this.keepAndPost({ method: 'showViz', data: view });
    }

    private showGraph(data: { pane: number }): void {
        this.openPanel();
        this.viewMessages = this.viewMessages.filter(
            message => message.method !== 'showGraph' || message.data.pane !== data.pane);
        this.keepAndPost({ method: 'showGraph', data });
    }

    /** A new visualizer shows the view last chosen, as Java's VizGUI reads it from the preferences. */
    private restoreMode({ id, mode }: VisualizerView): void {
        if (id === this.idWithMode)
            return;
        this.idWithMode = id;
        const savedMode = this.savedChoices.get<string>(VisualizerPanel.modeName);
        if (savedMode && savedMode !== mode)
            this.requests.do({ id, action: 'mode', mode: savedMode });
    }

    private doActionOfUser(action: { id: number, action: string, mode?: string }): void {
        if (action.action === 'mode')
            void this.savedChoices.update(VisualizerPanel.modeName, action.mode);
        this.defaults.noteActionOfUser(action.action);
        this.requests.do(action);
    }

    private openPanel(): vscode.WebviewPanel {
        if (this.panel) {
            if (!this.panel.visible)
                this.panel.reveal(this.panel.viewColumn, true);
            return this.panel;
        }
        const panel = vscode.window.createWebviewPanel('alloyVisualizer', 'Alloy Visualizer',
            { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
            { enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [] });
        this.pageIsReady = false;
        this.viewMessages = [];
        panel.webview.onDidReceiveMessage(({ method, data }: PageMessage) => this.actionsOfPage[method]?.(data));
        panel.onDidDispose(() => this.forgetPanel());
        panel.webview.html = this.page.withTheme(Settings.modernTheme);
        this.panel = panel;
        return panel;
    }

    private forgetPanel(): void {
        this.panel = undefined;
        if (this.shownId !== undefined)
            this.requests.notify('CloseGraph', { id: this.shownId });
        this.shownId = undefined;
    }

    private showAgain(): void {
        this.pageIsReady = true;
        this.viewMessages.forEach(message => this.post(message));
    }

    private keepAndPost(message: PageMessage): void {
        this.viewMessages.push(message);
        if (this.pageIsReady)
            this.post(message);
    }

    private post(message: PageMessage): void {
        void this.panel?.webview.postMessage(message);
    }
}
