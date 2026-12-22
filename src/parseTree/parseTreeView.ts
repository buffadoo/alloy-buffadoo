import * as vscode from 'vscode';
import { LanguageClient } from 'vscode-languageclient/node';
import { UnwrappedParameter } from '../server/unwrappedParameter';
import { labelFromHtml } from './parseTreeLabel';
import { ParseTreeNode } from './parseTreeNode';

/**
 * Java Alloy's Execute > Show Parse Tree: the nodes of the parse tree of a
 * model. The server sends the subnodes of a node when it is opened. A click
 * on a node selects its place in the model.
 */
export class ParseTreeView implements vscode.TreeDataProvider<ParseTreeNode> {
    private static readonly viewName = 'alloyBuffadoo.parseTree';
    private static readonly selectName = 'alloyBuffadoo.selectParseTreeNode';
    private readonly changed = new vscode.EventEmitter<void>();
    readonly onDidChangeTreeData = this.changed.event;
    private root: ParseTreeNode | undefined;

    constructor(private readonly client: LanguageClient) { }

    register(): vscode.Disposable[] {
        return [
            vscode.window.registerTreeDataProvider(ParseTreeView.viewName, this),
            vscode.commands.registerCommand(ParseTreeView.selectName, (node: ParseTreeNode) => this.selectInModel(node))
        ];
    }

    async show(uri: string): Promise<void> {
        const root = await this.client.sendRequest<ParseTreeNode | null>('ShowParseTree', new UnwrappedParameter([uri]));
        if (!root)
            return;
        this.root = root;
        this.changed.fire();
        await vscode.commands.executeCommand('setContext', 'alloyBuffadoo.parseTreeShown', true);
        await vscode.commands.executeCommand(`${ParseTreeView.viewName}.focus`);
    }

    getTreeItem(node: ParseTreeNode): vscode.TreeItem {
        const { None, Collapsed, Expanded } = vscode.TreeItemCollapsibleState;
        const openState = node === this.root ? Expanded : Collapsed;
        const item = new vscode.TreeItem(labelFromHtml(node.html), node.hasSubnodes ? openState : None);
        if (node.location)
            item.command = { command: ParseTreeView.selectName, title: 'Select in the Model', arguments: [node] };
        return item;
    }

    async getChildren(node?: ParseTreeNode): Promise<ParseTreeNode[]> {
        if (node)
            return this.client.sendRequest<ParseTreeNode[]>('ParseTreeSubnodes', new UnwrappedParameter([node.id]));
        return this.root ? [this.root] : [];
    }

    private async selectInModel({ location }: ParseTreeNode): Promise<void> {
        if (!location)
            return;
        const { uri, range } = this.client.protocol2CodeConverter.asLocation(location);
        const editor = await vscode.window.showTextDocument(uri, { preserveFocus: true, preview: true, selection: range });
        editor.revealRange(range, vscode.TextEditorRevealType.InCenterIfOutsideViewport);
    }
}
