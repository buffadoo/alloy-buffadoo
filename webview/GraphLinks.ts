import { targetOf } from "./Elements";
import type { ShownInstance } from "./ShownInstance";
import type { VizCards } from "./VizCards";

/** The connection between the atoms in the tables and in the graphs. */
export class GraphLinks {
    constructor(private readonly instance: ShownInstance, private readonly cards: VizCards) {
        cards.onPoint = names => {
            for (const line of document.querySelectorAll<HTMLElement>("#states .changes tr[data-atom]"))
                line.classList.toggle("pointed", names.includes(line.dataset.atom!));
        };
    }

    // Pointing at an atom in the table shows it in the graphs, and a click
    // moves the graphs to it.
    link(table: HTMLTableElement): void {
        table.addEventListener("mouseover", ev => this.cards.highlight(this.atomAt(ev) ?? null));
        table.addEventListener("mouseleave", () => this.cards.highlight(null));
        table.addEventListener("click", ev => {
            const atom = this.instance.isGraph ? this.atomAt(ev) : undefined;
            if (atom === undefined)
                return;
            ev.stopPropagation();
            this.cards.goTo(atom);
        });
    }

    private atomAt(event: Event): string | undefined {
        const name = targetOf(event).closest("tr")?.dataset.atom;
        return name === undefined ? undefined : this.cards.atomNamed(name);
    }
}
