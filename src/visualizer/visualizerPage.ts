import { readFileSync } from 'fs';
import * as path from 'path';

/** The page of the visualizer, with the style and the scripts that it uses put into it. */
export class VisualizerPage {
    private readonly html: string;

    constructor(folder: string) {
        const read = (name: string) => readFileSync(path.join(folder, name), 'utf8');
        this.html = read('VizPanel.html')
            .replace(/<link rel="stylesheet" href="(VizCards|RunResults)\.css">/g, (_, name) => `<style>${read(name + '.css')}</style>`)
            .replace(/<script src="(VizLayout|VizCards|LastingValues|RunResults|GraphFilter)\.js"><\/script>/g, (_, name) => `<script>${read(name + '.js')}</script>`);
    }

    withTheme(modern: boolean): string {
        return modern ? this.html.replace('<body>', '<body class="modern">') : this.html;
    }
}
