import * as path from 'path';
import * as vscode from 'vscode';
import { State } from 'vscode-languageclient/node';
import type { TextsToMeasure } from '../../webview/TextMeasures';
import { RunHistory } from '../runs/runHistory';
import { RunResultsColumn } from '../runs/runResultsColumn';
import { LanguageServer } from '../server/languageServer';
import { Settings } from '../settings';
import { FileMenu } from './fileMenu';
import { ImageExport } from './imageExport';
import { InstanceContent } from './instanceContent';
import { InstanceQueue } from './instanceQueue';
import { ModelPlace } from './modelPlace';
import { ViewFile } from './viewFile';
import { RunContent } from './runContent';
import { ServerLayout } from './serverLayout';
import { StepHighlight } from './stepHighlight';
import { ThemeMenu } from './themeMenu';
import { VisualizerDefaults } from './visualizerDefaults';
import { VisualizerPage } from './visualizerPage';
import { VisualizerRequests } from './visualizerRequests';
import { ViewFileChange } from './visualizerView';
import {
    dispatchWebviewToHost, parseWebviewToHostMessage,
    type HostToWebviewMessage, type HostToWebviewMessageOf, type ShowGraph, type ShowViz,
    type WebviewToHostHandlers, type WebviewToHostMethod
} from './webviewProtocol';

/** The window with the results of the runs at the left and the visualizer of the C++ language server at the right. */
export class VisualizerPanel {
    private static readonly modeName = 'vet.vizMode';
    private static readonly titleWithoutInstance = 'Visualizer';
    readonly results: RunResultsColumn;
    private readonly requests: VisualizerRequests;
    private readonly defaults = new VisualizerDefaults();
    /** What the panel does with each message that the page sends. */
    private readonly pageHandlers: WebviewToHostHandlers;
    /** The handlers of pageHandlers, for a check of a scenario that calls one directly. */
    readonly actionsOfPage: Map<string, (data: unknown) => unknown>;
    private panel: vscode.WebviewPanel | undefined;
    private pageIsReady = false;
    /** The messages that make the page show the current view when VS Code loads it again. */
    private viewMessages: HostToWebviewMessage[] = [];
    /** The visualizer that the panel shows, which the server forgets when the panel closes. */
    private shownId: number | undefined;
    private idWithMode: number | undefined;
    private takesFocus = false;
    readonly stepHighlight: StepHighlight;
    private readonly modelPlace = new ModelPlace();
    private readonly instanceQueue: InstanceQueue;
    private readonly instanceContent: InstanceContent;
    private readonly runContent: RunContent;
    private readonly viewFile = new ViewFile(() => this.doIfShown({ action: 'readViewFile' }));
    private readonly serverLayout = new ServerLayout(on => this.doIfShown({ action: 'layout', on }));

    constructor(
        server: LanguageServer,
        private readonly page: VisualizerPage,
        private readonly savedChoices: vscode.Memento,
        history: RunHistory,
        actionsOfResults: { stop(): void, open(link: string): void }
    ) {
        const { client } = server;
        this.results = new RunResultsColumn(history, actionsOfResults, message => this.post(message));
        this.instanceQueue = new InstanceQueue(link => {
            this.serverLayout.noteInstance(!Settings.modernTheme);
            void server.openInstance(this.defaults.requestedInstance(link, Settings.modernTheme));
        });
        this.requests = new VisualizerRequests(client);
        this.instanceContent = new InstanceContent(this.requests);
        this.stepHighlight = new StepHighlight(this.requests, this.modelPlace);
        this.runContent = new RunContent(history, link => void server.openInstance({ link, actions: [] }));
        const themeMenu = new ThemeMenu(this.requests, this.defaults);
        const fileMenu = new FileMenu(this.requests, this.defaults);
        const imageExport = new ImageExport(this.requests, message => this.post(message));
        this.pageHandlers = {
            ...this.results.actionsOfPage,
            ready: () => this.showAgain(),
            measuredTexts: data => this.requests.notify('MeasuredTexts', data),
            viewerEvent: data => this.requests.notify('ViewerEvent', data),
            closeGraph: data => this.requests.notify('CloseGraph', data),
            vizAction: data => this.doActionOfUser(data),
            themeMenu: data => themeMenu.choose(data),
            fileMenu: data => data.item === 'dot' ? this.serverLayout.doWithDrawing(() => fileMenu.choose(data)) : fileMenu.choose(data),
            exportDialog: data => this.serverLayout.doWithDrawing(() => imageExport.openDialog(data)),
            exportImage: data => imageExport.exportImage(data),
            pngPixels: data => imageExport.writePng(data),
            modernTheme: data => Settings.setModernTheme(data.on),
            copyInstance: () => this.sendInstanceToCopy(),
            copyRun: data => this.sendRunToCopy(data),
            openStepSource: data => this.stepHighlight.openSource(data.id),
            copyRunText: data => vscode.env.clipboard.writeText(data.text),
            createViewFile: () => this.createViewFile(),
            changeViewFile: data => this.changeViewFile(data),
            saveImages: data => this.instanceContent.saveImages(data),
            copyFailed: data => this.copyText(data)
        };
        this.actionsOfPage = new Map(Object.entries(this.pageHandlers as { [M in WebviewToHostMethod]: (data: unknown) => unknown }));
        client.onNotification('alloy/measureTexts', data => this.measureTexts(data));
        client.onNotification('alloy/showViz', data => this.showView(data));
        client.onNotification('alloy/showGraph', data => this.showGraph(data));
        client.onNotification('alloy/closeViz', () => this.showNoInstance());
        client.onDidChangeState(({ newState }) => {
            if (newState === State.Stopped)
                this.instanceQueue.reset();
        });
    }

    get isShown(): boolean {
        return this.panel !== undefined;
    }

    /** Shows the results and leaves the focus in the editor. */
    showResults(): void {
        this.openPanel();
        this.results.update();
    }

    openInstance(link: string): void {
        this.instanceQueue.request(link);
    }

    get hasInstance(): boolean {
        return this.shownId !== undefined;
    }

    closeInstance(): void {
        this.doIfShown({ action: 'closeAll' });
    }

    /** Gives the panel the focus when the instance that opens arrives. */
    takeFocus(): void {
        this.takesFocus = true;
    }

    /** Moves the panel to a window of its own. */
    async moveToNewWindow(): Promise<void> {
        const panel = this.openPanel();
        panel.reveal(panel.viewColumn, false);
        await vscode.commands.executeCommand('workbench.action.moveEditorToNewWindow');
        this.modelPlace.notePanelHasOwnWindow();
    }

    applyTheme(): void {
        this.post({ method: 'modernTheme', data: { on: Settings.modernTheme } });
        this.serverLayout.switch(!Settings.modernTheme);
    }

    private doIfShown(action: { action: string, [option: string]: unknown }): void {
        if (this.shownId !== undefined)
            this.requests.do({ id: this.shownId, ...action });
    }

    /** Shows only the results after the server closed its last instance. */
    private showNoInstance(): void {
        this.shownId = undefined;
        this.viewMessages = [];
        this.stepHighlight.clear();
        if (this.panel)
            this.panel.title = VisualizerPanel.titleWithoutInstance;
        this.post({ method: 'closeViz', data: {} });
        if (this.instanceQueue.complete())
            this.results.markLink(undefined);
    }

    private measureTexts(data: TextsToMeasure): void {
        this.openPanel();
        this.shownId = data.id;
        this.keepAndPost({ method: 'measureTexts', data });
    }

    private showView(view: ShowViz): void {
        if (this.instanceContent.take(view) || this.runContent.take(view))
            return;
        const panel = this.openPanel();
        this.shownId = view.id;
        const action = this.defaults.actionBefore(view);
        if (action) {
            this.requests.do(action);
            return;
        }
        if (view.file)
            panel.title = `Visualizer: ${path.basename(view.file)}`;
        this.viewFile.noteView(view.model, view.viewFile);
        this.restoreMode(view);
        if (this.takesFocus)
            panel.reveal(panel.viewColumn, false);
        this.takesFocus = false;
        this.viewMessages = [];
        // The cards stay where the user put them during an export.
        if (this.serverLayout.completeForExport()) {
            this.viewMessages.push({ method: 'showViz', data: view });
            return;
        }
        this.keepAndPost({ method: 'showViz', data: view });
        void this.stepHighlight.show(view);
        if (this.instanceQueue.complete())
            this.results.markFile(view.file);
    }

    /** Creates the .view file of the model, or opens the existing one, beside the picture. */
    private createViewFile(): Promise<void> {
        return this.withViewFile('The .view file was not opened. ', async file => void await this.modelPlace.open(file));
    }

    /** Changes the .view file of the model, which is created first when there is none. */
    private changeViewFile(change: ViewFileChange): Promise<void> {
        return this.withViewFile('The .view file was not changed. ', (file, id) =>
            ViewFile.change(file, text => this.requests.viewFileEdits(id, text, change)));
    }

    private async withViewFile(failure: string, use: (file: string, id: number) => Promise<void>): Promise<void> {
        const id = this.shownId;
        if (id === undefined)
            return;
        try {
            await use(await ViewFile.create(await this.requests.derivedViewFile(id)), id);
        } catch (error) {
            void vscode.window.showWarningMessage(failure + String(error));
        }
    }

    private async sendInstanceToCopy(): Promise<void> {
        const view = this.viewMessages.find((message): message is HostToWebviewMessageOf<'showViz'> =>
            message.method === 'showViz')?.data;
        if (!view)
            return;
        try {
            this.post({ method: 'instanceToCopy', data: await this.instanceContent.read(view) });
        } catch (error) {
            this.post({ method: 'instanceToCopy', data: { error: String(error) } });
        }
    }

    private async sendRunToCopy({ number }: { number: number }): Promise<void> {
        try {
            const instances = await this.runContent.read(number, this.shownId === undefined ? undefined : this.results.link);
            this.post({ method: 'runToCopy', data: { number, instances } });
        } catch (error) {
            void vscode.window.showWarningMessage('The run was not copied. ' + String(error));
        }
    }

    /** Copies at least the text, when there is one, after the page could not write the clipboard. */
    private async copyText({ text, reason }: { text?: string, reason: string }): Promise<void> {
        if (text !== undefined)
            await vscode.env.clipboard.writeText(text);
        void vscode.window.showWarningMessage(
            (text === undefined ? 'The instance was not copied. ' : 'The instance was copied without the images of its graphs. ') + reason);
    }

    private showGraph(data: ShowGraph): void {
        this.openPanel();
        this.viewMessages = this.viewMessages.filter(
            message => message.method !== 'showGraph' || message.data.pane !== data.pane);
        this.keepAndPost({ method: 'showGraph', data });
    }

    /** A new visualizer shows the view last chosen, as Java's VizGUI reads it from the preferences. */
    private restoreMode({ id, mode }: ShowViz): void {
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
        const panel = vscode.window.createWebviewPanel('vetVisualizer', VisualizerPanel.titleWithoutInstance,
            { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
            { enableScripts: true, retainContextWhenHidden: true, localResourceRoots: [] });
        this.pageIsReady = false;
        this.viewMessages = [];
        panel.webview.onDidReceiveMessage((raw: unknown) => {
            const result = parseWebviewToHostMessage(raw);
            if (!result.ok) {
                console.warn('The visualizer ignored a message from its page: ' + result.error);
                return;
            }
            dispatchWebviewToHost(this.pageHandlers, result.message);
        });
        panel.onDidDispose(() => this.forgetPanel());
        panel.webview.html = this.page.withTheme(Settings.modernTheme);
        this.panel = panel;
        this.modelPlace.usePanel(panel);
        return panel;
    }

    private forgetPanel(): void {
        this.panel = undefined;
        this.doIfShown({ action: 'closeAll' });
        this.shownId = undefined;
        this.stepHighlight.clear();
        this.instanceQueue.reset();
        this.results.markLink(undefined);
    }

    private showAgain(): void {
        this.pageIsReady = true;
        this.results.send();
        this.viewMessages.forEach(message => this.post(message));
    }

    private keepAndPost(message: HostToWebviewMessage): void {
        this.viewMessages.push(message);
        if (this.pageIsReady)
            this.post(message);
    }

    private post(message: HostToWebviewMessage): void {
        void this.panel?.webview.postMessage(message);
    }
}
