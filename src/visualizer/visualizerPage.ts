import { readFileSync } from 'fs';
import * as path from 'path';
import { contentSecurityPolicy, createCspNonce } from './webviewCsp';

/** The page of the visualizer, with the styles and the script that it uses put into it. */
export class VisualizerPage {
    private readonly html: string;

    constructor(extensionFolder: string) {
        const read = (name: string) => readFileSync(path.join(extensionFolder, name), 'utf8');
        this.html = read('webview/VizPanel.html')
            .replace(/<link rel="stylesheet" href="(VizCards|Sequence|RunResults)\.css">/g, (_, name) => `<style>${read(`webview/${name}.css`)}</style>`)
            .replace('<head>', () => '<head>\n    <meta http-equiv="Content-Security-Policy" content="__CSP__">')
            .replace('<script src="../out/visualizer.js"></script>', () => `<script nonce="__CSP_NONCE__">${read('out/visualizer.js')}</script>`);
    }

    withTheme(modern: boolean): string {
        const nonce = createCspNonce();
        const html = this.html
            .replace('__CSP__', () => contentSecurityPolicy(nonce))
            .replace('<script nonce="__CSP_NONCE__">', () => `<script nonce="${nonce}">`);
        return modern ? html.replace('<body>', () => '<body class="modern">') : html;
    }
}
