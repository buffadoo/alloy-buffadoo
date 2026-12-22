/**
 * A list or a text as the whole parameter of a message, as the server's own
 * methods take it. The client library puts these into another list, and
 * leaves objects as they are.
 */
export class UnwrappedParameter {
    constructor(private readonly value: string | readonly unknown[]) { }

    toJSON(): unknown {
        return this.value;
    }
}
