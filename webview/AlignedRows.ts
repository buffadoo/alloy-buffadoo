function rowsOf(card: HTMLElement): Map<string, HTMLElement> {
    return new Map([...card.querySelectorAll<HTMLElement>("[data-row]")].map(row => [row.dataset.row!, row]));
}

function topIn(card: HTMLElement, row: HTMLElement): number {
    return row.getBoundingClientRect().top - card.getBoundingClientRect().top;
}

function moveDown(row: HTMLElement, distance: number): void {
    row.style.marginTop = parseFloat(getComputedStyle(row).marginTop) + distance + "px";
}

/** Gives the cards of an atom the same width, and the rows that both have the same height in the card. */
export function alignRows(first: HTMLElement, second: HTMLElement): void {
    const width = Math.max(first.offsetWidth, second.offsetWidth) + 2 + "px";
    first.style.width = second.style.width = width;
    const rows = rowsOf(first), others = rowsOf(second), places = new Map([...others.keys()].map((name, i) => [name, i]));
    let last = -1;
    for (const [name, row] of rows) {
        const place = places.get(name) ?? -1;
        if (place <= last)
            continue;
        last = place;
        const other = others.get(name)!, distance = topIn(second, other) - topIn(first, row);
        if (distance !== 0)
            moveDown(distance > 0 ? row : other, Math.abs(distance));
    }
}
