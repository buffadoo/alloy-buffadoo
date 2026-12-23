/**
 * The layout and the drawing of the graphs by the server. The modern theme lays
 * out the graphs itself, and needs them only for an export.
 */
export class ServerLayout {
    private isOn = false;
    private onDrawn: (() => void) | undefined;

    constructor(private readonly tellServer: (isOn: boolean) => void) { }

    /** Notes whether the server draws the instance that it opens now. */
    noteInstance(isOn: boolean): void {
        this.isOn = isOn;
        this.onDrawn = undefined;
    }

    switch(isOn: boolean): void {
        this.isOn = isOn;
        this.tellServer(isOn);
    }

    /** Does an export after the server has drawn the graphs. */
    async doWithDrawing(exportGraph: () => Promise<void>): Promise<void> {
        if (!this.isOn)
            await new Promise<void>(resolve => {
                this.onDrawn = resolve;
                this.switch(true);
            });
        await exportGraph();
    }

    /** Takes the view that the server sends. True when it is only the drawing for an export, so that the page already shows it. */
    completeForExport(): boolean {
        const onDrawn = this.onDrawn;
        this.onDrawn = undefined;
        onDrawn?.();
        return onDrawn !== undefined;
    }
}
