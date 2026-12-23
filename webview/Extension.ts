import type { FilterRule } from "./GraphFilter";

/** What VS Code keeps for the page when it loads the page again. */
interface PageState {
    filterRules?: FilterRule[];
}

interface VsCodeApi {
    postMessage(message: object): void;
    getState(): PageState | undefined;
    setState(state: PageState): void;
}

declare const acquireVsCodeApi: (() => VsCodeApi) | undefined;

/** The extension, to which the page sends messages. A page that is opened outside VS Code has none. */
export class Extension {
    private readonly api = typeof acquireVsCodeApi === "function" ? acquireVsCodeApi() : null;

    get isConnected(): boolean {
        return this.api !== null;
    }

    post(method: string, data?: object): void {
        this.api?.postMessage(data === undefined ? { method } : { method, data });
    }

    get filterRules(): FilterRule[] | undefined {
        return this.api?.getState()?.filterRules;
    }

    keepFilterRules(filterRules: FilterRule[]): void {
        this.api?.setState({ ...this.api.getState(), filterRules });
    }
}
