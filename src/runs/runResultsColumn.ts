import * as vscode from 'vscode';
import { realPath } from '../realPath';
import { RunHistory } from './runHistory';
import type { HostToWebviewMessage, WebviewToHostHandlers } from '../visualizer/webviewProtocol';

interface RunActions {
    stop(): void;
    open(link: string): void;
}

/** The column of the window that shows the results of the runs, with a mark at the card of the shown instance. */
export class RunResultsColumn {
    private updateIsPlanned = false;
    private shownLink: string | undefined;
    private shownFile: string | undefined;
    readonly actionsOfPage: Pick<WebviewToHostHandlers, 'openResult' | 'stopRun' | 'showProblems' | 'clearResults'> = {
        openResult: ({ link }) => this.actions.open(link),
        stopRun: () => this.actions.stop(),
        showProblems: () => vscode.commands.executeCommand('workbench.actions.view.problems'),
        clearResults: () => {
            this.history.clear();
            this.send();
        }
    };

    constructor(
        private readonly history: RunHistory,
        private readonly actions: RunActions,
        private readonly postToPage: (message: HostToWebviewMessage) => void
    ) { }

    get link(): string | undefined {
        return this.shownLink;
    }

    /** Sends the runs to the page, once for all messages that arrive together. */
    update(): void {
        if (this.updateIsPlanned)
            return;
        this.updateIsPlanned = true;
        setTimeout(() => {
            this.updateIsPlanned = false;
            this.send();
        }, 30);
    }

    send(): void {
        this.postToPage({ method: 'runs', data: { runs: this.history.runs, shownLink: this.shownLink } });
    }

    markLink(link: string | undefined): void {
        this.shownLink = link;
        this.shownFile = undefined;
        this.update();
    }

    /** Marks the card of a file. A file without a card, such as that of a new trace, keeps the mark where it is. */
    markFile(file: string): void {
        if (file === this.shownFile)
            return;
        this.shownFile = file;
        const link = this.history.instanceLinks.find(candidate => fileOf(candidate) === realPath(file));
        if (link && link !== this.shownLink) {
            this.shownLink = link;
            this.update();
        }
    }
}

/** The file of a link without symbolic links. */
export function fileOf(link: string): string {
    return realPath(link.slice(RunHistory.instanceLinkStart.length));
}
