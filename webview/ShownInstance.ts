import type { Extension } from "./Extension";
import type { InstanceBoundData, InstanceBoundWebviewMethod } from "../src/visualizer/webviewProtocol";
import { instanceMessage } from "../src/visualizer/webviewProtocol";
import type { Trace, View } from "./View";

/** The instance that the page shows, as the server last sent it. */
export class ShownInstance {
    view: View | null = null;

    constructor(private readonly extension: Extension) {}

    get trace(): Trace | null {
        return this.view?.variables ?? null;
    }

    /** Whether the page shows graphs, and not a text, a table or a tree. */
    get isGraph(): boolean {
        return this.view?.mode === "viz";
    }

    replace(view: View): void {
        if (this.view?.id !== view.id)
            this.post("closeGraph", {});
        this.view = view;
    }

    /** Sends the extension a message about the instance. */
    post<M extends InstanceBoundWebviewMethod>(method: M, data: InstanceBoundData<M>): void {
        if (this.view)
            this.extension.post(method, instanceMessage(method, this.view.id, data).data);
    }

    sendAction(action: InstanceBoundData<"vizAction">): void {
        if (this.view)
            this.post("vizAction", action);
    }

    showStep(before: number): void {
        this.sendAction({ action: "showState", state: before });
    }

    // The Theme menu and the Magic Layout button: the extension asks
    // Java's questions and chooses the files, and then sends the action.
    chooseThemeItem(item: string): void {
        if (this.view)
            this.post("themeMenu", { item, themeFile: this.view.themeFile, changedStates: this.view.themeChangedStates });
    }
}
