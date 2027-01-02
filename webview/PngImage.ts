import type { PngPixels, RenderPng } from "../src/visualizer/webviewProtocol";
import { contextOf, draw } from "./JavaDrawing";

// The pixels of the PNG: the server's drawing on a canvas of the size
// of the image, as RGB in base64.
export function pngPixels({ id, pane, scale, dpi, file, drawing }: RenderPng): PngPixels {
    const { width, height, commands } = drawing, canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = contextOf(canvas);
    draw(ctx, commands, 12);
    const rgba = ctx.getImageData(0, 0, width, height).data, rgb = new Uint8Array(width * height * 3);
    for (let i = 0, j = 0; i < rgba.length; i += 4) {
        rgb[j++] = rgba[i];
        rgb[j++] = rgba[i + 1];
        rgb[j++] = rgba[i + 2];
    }
    const partLength = 0x8000;
    let binary = "";
    for (let i = 0; i < rgb.length; i += partLength)
        binary += String.fromCharCode(...rgb.subarray(i, i + partLength));
    return { id, pane, scale, dpi, file, pixels: btoa(binary) };
}
