// The text of a Swing label: text that starts with <html> is HTML, of
// which the theme panel uses <b> and <font color>; other text is
// shown as it is.
export function labelNodes(text: string): Node[] {
    if (!text.startsWith("<html>"))
        return [document.createTextNode(text)];
    return copyOf(new DOMParser().parseFromString(text, "text/html").body);
}

function copyOf(node: Node): Node[] {
    if (node.nodeType === Node.TEXT_NODE)
        return [document.createTextNode(node.textContent ?? "")];
    const children = [...node.childNodes].flatMap(copyOf), tag = node.nodeName.toLowerCase();
    if (tag !== "b" && tag !== "font")
        return children;
    const copy = document.createElement(tag === "b" ? "b" : "span");
    const color = tag === "font" ? (node as Element).getAttribute("color") ?? "" : "";
    if (/^#[0-9a-fA-F]{6}$/.test(color))
        copy.style.color = color;
    copy.append(...children);
    return [copy];
}
