import { elementById } from "./Elements";
import type { Extension } from "./Extension";
import { javaDoubleText, parseJavaDouble } from "./JavaDouble";
import type { ImageChoicePayload } from "../src/visualizer/webviewProtocol";

/** The graph to export, with the sizes that the dialog shows. */
export interface ExportSizes {
    id: number;
    pane: number;
    pixelWidth: number;
    pixelHeight: number;
    /** The width and the height in inches. */
    width: string;
    height: string;
    ratio: number;
    totalWidth: number;
    totalHeight: number;
    scale: number;
}

type SizeField = "width" | "height" | "resolution";

const lowest = 0.01, highest = 10000, badColor = "rgb(255, 200, 200)";

function inputOf(name: string): HTMLInputElement {
    return elementById<HTMLInputElement>("export" + name);
}

function isInRange(value: number): boolean {
    return value >= lowest && value <= highest;
}

/** The dialog of GraphViewer.alloySaveAs, with the checks of alloyRefresh. */
export class ExportDialog {
    private readonly dialog = elementById("exportDialog");
    private readonly message = elementById("exportMsg");
    private readonly fields: Record<SizeField, HTMLInputElement> =
        { width: inputOf("W1"), height: inputOf("H1"), resolution: inputOf("D1") };
    private readonly pdfResolution = inputOf("Dp1");
    private readonly currentSizeChoice = inputOf("B1");
    private readonly givenSizeChoice = inputOf("B2");
    private readonly pdfChoice = inputOf("B3");
    /** Java keeps the last resolution in oldDPI. */
    private lastResolution = 72;
    private sizes: ExportSizes | null = null;

    constructor(private readonly extension: Extension) {
        for (const choice of [this.currentSizeChoice, this.givenSizeChoice, this.pdfChoice])
            choice.addEventListener("change", () => this.updateChoice());
        for (const [field, input] of Object.entries(this.fields))
            input.addEventListener("input", () => this.checkSizes(field as SizeField));
        elementById("exportCancel").addEventListener("click", () => this.close());
        elementById("exportOk").addEventListener("click", () => this.accept());
    }

    open(sizes: ExportSizes): void {
        this.sizes = sizes;
        elementById("exportW").textContent = "Width: " + sizes.pixelWidth + " pixels";
        elementById("exportH").textContent = "Height: " + sizes.pixelHeight + " pixels";
        this.fields.width.value = sizes.width;
        this.fields.height.value = sizes.height;
        this.fields.resolution.value = this.pdfResolution.value = String(Math.trunc(this.lastResolution));
        this.currentSizeChoice.checked = true;
        this.checkSizes();
        this.updateChoice();
        this.dialog.style.display = "flex";
    }

    close(): void {
        this.dialog.style.display = "none";
    }

    keepResolution(dpi: number): void {
        this.lastResolution = dpi;
    }

    private updateChoice(): void {
        const hasGivenSize = this.givenSizeChoice.checked;
        for (const input of Object.values(this.fields))
            input.disabled = !hasGivenSize;
        this.pdfResolution.disabled = !this.pdfChoice.checked;
        this.clearMessage();
        if (hasGivenSize)
            this.checkSizes("width");
        else
            this.clearColors();
    }

    // Checks the sizes and gives the width in pixels, or 0 for a wrong size. A
    // width that the user changed gives the height, and the other way around.
    private checkSizes(changed?: SizeField): number {
        const { width: widthInput, height: heightInput, resolution } = this.fields, { ratio } = this.sizes!;
        this.clearColors();
        let width = parseJavaDouble(widthInput.value) ?? 0, height = parseJavaDouble(heightInput.value) ?? 0;
        const dpi = parseJavaDouble(resolution.value) ?? 0;
        if (changed === "width") {
            height = Math.trunc(width * 100 / ratio) / 100;
            heightInput.value = javaDoubleText(height);
        }
        if (changed === "height") {
            width = Math.trunc(height * 100 * ratio) / 100;
            widthInput.value = javaDoubleText(width);
        }
        // Each check is made, so that the message is about the last wrong size.
        const areRight = [
            this.checkRange(resolution, dpi, "DPI", false),
            this.checkRange(heightInput, height, "Height", changed === "width"),
            this.checkRange(widthInput, width, "Width", changed === "height")];
        if (areRight.includes(false)) {
            this.showPixels("", "");
            return 0;
        }
        this.clearMessage();
        this.showPixels(" (" + Math.trunc(width * dpi) + " pixels)", " (" + Math.trunc(height * dpi) + " pixels)");
        return Math.trunc(width * dpi);
    }

    private checkRange(input: HTMLInputElement, value: number, name: string, isComputed: boolean): boolean {
        if (isInRange(value))
            return true;
        input.style.background = badColor;
        this.message.textContent = name + " must be between " + lowest + " and " + highest;
        if (isComputed)
            input.value = "";
        return false;
    }

    private showPixels(width: string, height: string): void {
        elementById("exportW2").textContent = " inches" + width;
        elementById("exportH2").textContent = " inches" + height;
    }

    private clearColors(): void {
        for (const input of Object.values(this.fields))
            input.style.background = "";
    }

    private clearMessage(): void {
        this.message.textContent = "\u00a0";
    }

    private accept(): void {
        const { id, pane } = this.sizes!, choice = this.imageChoice();
        if (choice)
            this.extension.post("exportImage", { id, pane, ...choice });
    }

    // What the user chose, or null when a size is wrong.
    private imageChoice(): ImageChoicePayload | null {
        const { totalWidth, totalHeight, scale } = this.sizes!;
        if (this.pdfChoice.checked)
            return { kind: "pdf", dpi: parseJavaDouble(this.pdfResolution.value) ?? -1 };
        if (!this.givenSizeChoice.checked)
            return { kind: "png", dpi: 72, scale };
        const widthInPixel = this.checkSizes("resolution"), scaleOfImage = widthInPixel / totalWidth;
        if (this.message.textContent!.trim().length > 0)
            return null;
        return { kind: "png", dpi: parseJavaDouble(this.fields.resolution.value) ?? 0, scale: scaleOfImage, widthInPixel,
                 heightInPixel: Math.trunc(totalHeight * scaleOfImage) };
    }
}
