import { readFileSync } from 'fs';
import * as path from 'path';

/** The page of the visualizer, with the styles and the script that it uses put into it. */
export class VisualizerPage {
    private readonly html: string;

    constructor(extensionFolder: string) {
        const read = (name: string) => readFileSync(path.join(extensionFolder, name), 'utf8');
        this.html = read('webview/VizPanel.html')
            .replace(/<link rel="stylesheet" href="(VizCards|RunResults)\.css">/g, (_, name) => `<style>${read(`webview/${name}.css`)}</style>`)
            .replace('<script src="../out/visualizerParts.js"></script>', () => `<script>${read('out/visualizerParts.js')}</script>`);
    }

    withTheme(modern: boolean): string {
        return modern ? this.html.replace('<body>', '<body class="modern">') : this.html;
    }
}
