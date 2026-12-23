/** The parameter of the server's OpenModel: an instance, and what to do before it is shown. */
export interface RequestedInstance {
    link: string;
    /** The state to show first, or the state that is shown now. */
    state?: number;
    actions: { action: string, [option: string]: unknown }[];
}
