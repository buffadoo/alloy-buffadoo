import * as vscode from 'vscode';
import { CodeLensRequest, LanguageClient, Middleware } from 'vscode-languageclient/node';
import { Settings } from '../settings';

/** The links in the editor that run the commands of a model, above each command or on its keyword. */
export class RunLinks {
    static readonly commandName = 'alloyBuffadoo.runCommand';

    readonly middleware: Middleware = {
        provideCodeLenses: async (document, token, askServer) => {
            if (Settings.runLinkPlace !== 'aboveCommand')
                return [];
            return (await askServer(document, token))?.map(lens => new vscode.CodeLens(lens.range, {
                title: `$(play) ${this.verbAt(document, lens.range)}`,
                command: RunLinks.commandName,
                arguments: lens.command?.arguments
            }));
        },
        provideDocumentLinks: async (document, token, askServer) => {
            if (Settings.runLinkPlace !== 'onKeyword')
                return [];
            return (await askServer(document, token))?.map(link => {
                const runLink = new vscode.DocumentLink(link.range,
                    link.target?.with({ path: RunLinks.commandName }));
                runLink.tooltip = `${this.verbAt(document, link.range)} this command`;
                return runLink;
            });
        }
    };

    /** Asks the editor to show the links again after the setting changed. */
    refresh(client: LanguageClient): void {
        for (const document of vscode.workspace.textDocuments)
            client.getFeature(CodeLensRequest.method).getProvider(document)?.onDidChangeCodeLensEmitter.fire();
    }

    private verbAt(document: vscode.TextDocument, range: vscode.Range): string {
        return /\bcheck\b/.test(document.lineAt(range.start.line).text) ? 'Check' : 'Run';
    }
}
