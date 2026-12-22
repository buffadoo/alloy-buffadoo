import { Location } from 'vscode-languageclient/node';

/** A node as the server's ShowParseTree and ParseTreeSubnodes send it. */
export interface ParseTreeNode {
    id: number;
    html: string;
    hasSubnodes: boolean;
    location: Location | null;
}
