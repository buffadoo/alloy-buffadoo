import type { GraphPane } from "./GraphPane";
import { type DrawCommand, contextOf, draw } from "./JavaDrawing";
import { isModern } from "./Look";

const margin = 40, mostPixels = 8000;

function makeCanvas(width: number, height: number): { canvas: HTMLCanvasElement, context: CanvasRenderingContext2D, scale: number } {
    const canvas = document.createElement("canvas"), scale = Math.min(2, mostPixels / width, mostPixels / height);
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    const context = contextOf(canvas);
    context.scale(scale, scale);
    return { canvas, context, scale };
}

/** The drawing of the server as the address of a PNG. */
export function imageOfDrawing({ width, height, commands }: { width: number, height: number, commands: DrawCommand[] }): string {
    const { canvas, context } = makeCanvas(width, height);
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, width, height);
    draw(context, commands, 12);
    return canvas.toDataURL("image/png");
}

/** The cards and the arrows of a graph as the address of a PNG, without the zoom of the window. */
export async function imageOfCards({ world }: GraphPane, size: { width: number, height: number }): Promise<string> {
    const width = size.width + 2 * margin, height = size.height + 2 * margin;
    const page = document.createElement("body"), graph = world.cloneNode(true) as HTMLElement, style = document.createElement("style");
    page.className = "modern";
    page.style.height = height + "px";
    graph.style.transform = `translate(${margin}px, ${margin}px)`;
    graph.classList.remove("highlighting");
    graph.querySelectorAll(".pointed").forEach(card => card.classList.remove("pointed"));
    style.textContent = [...document.querySelectorAll("style")].map(e => e.textContent).join("\n");
    page.append(style, graph);
    // VS Code gives the page its colours in the style of the root.
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), content = document.createElementNS(svg.namespaceURI!, "foreignObject");
    for (const e of [svg, content]) {
        e.setAttribute("width", String(width));
        e.setAttribute("height", String(height));
    }
    svg.setAttribute("style", document.documentElement.getAttribute("style") ?? "");
    content.append(page);
    svg.append(content);
    const image = new Image();
    image.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    await image.decode();
    const { canvas, context } = makeCanvas(width, height);
    context.fillStyle = getComputedStyle(document.body).backgroundColor;
    context.fillRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);
    return canvas.toDataURL("image/png");
}

/** The images beside each other, with a line between them, as one PNG. */
export async function imageBeside(addresses: string[]): Promise<Blob> {
    if (addresses.length === 0)
        throw new Error("The instance has no graph.");
    const images = await Promise.all(addresses.map(async address => {
        const image = new Image();
        image.src = address;
        await image.decode();
        return image;
    }));
    const canvas = document.createElement("canvas"), context = contextOf(canvas), line = 2;
    canvas.width = images.reduce((width, image) => width + image.width + line, -line);
    canvas.height = Math.max(...images.map(image => image.height));
    context.fillStyle = "#808080";
    context.fillRect(0, 0, canvas.width, canvas.height);
    let x = 0;
    for (const image of images) {
        context.fillStyle = isModern() ? getComputedStyle(document.body).backgroundColor : "#ffffff";
        context.fillRect(x, 0, image.width, canvas.height);
        context.drawImage(image, x, 0);
        x += image.width + line;
    }
    return new Promise((resolve, reject) => canvas.toBlob(blob => blob ? resolve(blob) : reject(new Error("The image is too large.")), "image/png"));
}
