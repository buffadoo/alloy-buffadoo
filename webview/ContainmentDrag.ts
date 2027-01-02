import type { CardDrag } from "./CardDrag";
import type { GraphPane } from "./GraphPane";
import type { Point } from "./Layout";
import type { Containment } from "./View";

/** What the user does with a card: one of the sentences becomes true, or the part leaves its whole. */
export interface ContainmentChoice {
    contain(sentences: string[], whole: HTMLElement): void;
    takeOut(part: string, whole: string): void;
}

/** The containments that are possible in a picture and what happens when the user chooses one. */
interface PossibleDrags {
    containments: Containment[];
    /** A distance in the window as a distance in the picture. */
    inGraph: (distance: Point) => Point;
    choice: ContainmentChoice;
}

/** The card around a card, or null. */
function cardAround(card: HTMLElement): HTMLElement | null {
    return card.parentElement!.closest<HTMLElement>(".card");
}

function isIn({ left, right, top, bottom }: DOMRect, { clientX, clientY }: PointerEvent): boolean {
    return clientX >= left && clientX <= right && clientY >= top && clientY <= bottom;
}

/** Dragging a card into another one or out of it. A containment is about all atoms of a sig, so all their cards have a mark. */
export class ContainmentDrag implements CardDrag {
    private static readonly leastDistance = 5;
    private readonly part: string;
    private readonly containments: Containment[];
    private moved: Point = { x: 0, y: 0 };
    private hasStarted = false;

    private constructor(private readonly pane: GraphPane, private readonly card: HTMLElement, private readonly possible: PossibleDrags) {
        this.part = card.dataset.atom!;
        this.containments = ContainmentDrag.withPart(possible.containments, this.part);
    }

    /** The drag of the card, or of the nearest one around it, that another card can contain. */
    static of(innermost: HTMLElement, pane: GraphPane, possible: PossibleDrags): ContainmentDrag | undefined {
        for (let card: HTMLElement | null = innermost; card; card = cardAround(card))
            if (ContainmentDrag.withPart(possible.containments, card.dataset.atom!).length > 0)
                return new ContainmentDrag(pane, card, possible);
        return undefined;
    }

    private static withPart(containments: Containment[], part: string): Containment[] {
        return containments.filter(({ parts }) => parts.includes(part));
    }

    move({ x, y }: Point, event: PointerEvent): void {
        this.moved = { x: this.moved.x + x, y: this.moved.y + y };
        if (!this.hasStarted && Math.hypot(this.moved.x, this.moved.y) < ContainmentDrag.leastDistance)
            return;
        if (!this.hasStarted)
            this.start();
        const distance = this.possible.inGraph(this.moved), whole = this.wholeAt(event);
        this.card.style.transform = `translate(${distance.x}px, ${distance.y}px)`;
        for (const card of this.pane.cards.values())
            card.classList.toggle("receiving", card === whole);
    }

    stop(event: PointerEvent): void {
        if (!this.hasStarted)
            return;
        const whole = this.wholeAt(event), around = cardAround(this.card);
        this.reset();
        if (whole && whole !== around)
            this.possible.choice.contain(this.containments.filter(({ wholes }) => wholes.includes(whole.dataset.atom!)).map(({ sentence }) => sentence), whole);
        else if (!whole && around && !isIn(around.getBoundingClientRect(), event))
            this.possible.choice.takeOut(this.part, around.dataset.atom!);
    }

    private start(): void {
        this.hasStarted = true;
        const parts = new Set(this.containments.flatMap(({ parts }) => parts)), around = cardAround(this.card);
        this.card.classList.add("dragged");
        this.card.closest(".root")!.classList.add("with-dragged");
        for (const [atom, card] of this.pane.cards) {
            card.classList.toggle("moving", parts.has(atom));
            card.classList.toggle("accepting", card !== around && this.accepts(card));
        }
    }

    private reset(): void {
        this.card.style.transform = "";
        for (const card of this.pane.cards.values())
            card.classList.remove("dragged", "with-dragged", "moving", "accepting", "receiving");
    }

    private accepts(card: HTMLElement): boolean {
        return !this.card.contains(card) && this.containments.some(({ wholes }) => wholes.includes(card.dataset.atom!));
    }

    /** The innermost card under the mouse that can contain the dragged one. */
    private wholeAt({ clientX, clientY }: PointerEvent): HTMLElement | undefined {
        return document.elementsFromPoint(clientX, clientY)
            .filter((e): e is HTMLElement => e instanceof HTMLElement && e.matches(".card") && this.pane.cards.get(e.dataset.atom!) === e)
            .find(card => this.accepts(card));
    }
}
