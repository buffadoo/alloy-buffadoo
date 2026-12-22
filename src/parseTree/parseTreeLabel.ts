const characters: { [entity: string]: string } = { lt: '<', gt: '>', amp: '&', apos: "'", quot: '"' };

/** The HTML of a node as text, and the ranges of the text that the HTML shows in bold. */
export function labelFromHtml(html: string): { label: string, highlights: [number, number][] } {
    const highlights: [number, number][] = [];
    let label = '';
    let boldStart = 0;
    // The labels of a tree in VS Code have no italics, so <i> adds nothing.
    for (const [part, tag, entity, code] of html.matchAll(/<(\/?[bi])>|&(?:([a-z]+)|#(\d+));|[^<&]+|[<&]/g)) {
        if (tag === 'b')
            boldStart = label.length;
        else if (tag === '/b' && label.length > boldStart)
            highlights.push([boldStart, label.length]);
        else if (!tag)
            label += code ? String.fromCharCode(Number(code)) : characters[entity] ?? part;
    }
    return { label, highlights };
}
