/**
 * Opens one instance at a time. When the user asks for more instances while
 * one opens, only the last of them opens after it.
 */
export class InstanceOpenings {
    private isOpening = false;
    private nextLink: string | undefined;

    constructor(private readonly open: (link: string) => void) { }

    request(link: string): void {
        if (this.isOpening) {
            this.nextLink = link;
            return;
        }
        this.isOpening = true;
        this.open(link);
    }

    /** Tells that the instance is shown or cannot be shown. True when no other instance opens after it. */
    complete(): boolean {
        const link = this.nextLink;
        this.reset();
        if (link === undefined)
            return true;
        this.request(link);
        return false;
    }

    reset(): void {
        this.isOpening = false;
        this.nextLink = undefined;
    }
}
