// The elements that several parts of the page are made of.

/** An element of VizPanel.html. */
export function elementById<Kind extends HTMLElement = HTMLElement>(id: string): Kind {
    const element = document.getElementById(id);
    if (!element)
        throw new Error("The page has no element " + id);
    return element as Kind;
}

export function targetOf(event: Event): Element {
    return event.target as Element;
}

export function textSpan(text: string, className: string): HTMLSpanElement {
    const span = document.createElement("span");
    span.textContent = text;
    span.className = className;
    return span;
}

export function textButton(text: string, title: string, onClick: (button: HTMLButtonElement, event: MouseEvent) => void,
                           className = ""): HTMLButtonElement {
    const button = document.createElement("button");
    button.textContent = text;
    button.title = title;
    button.className = className;
    button.addEventListener("click", ev => onClick(button, ev));
    return button;
}

export function element<Tag extends keyof HTMLElementTagNameMap>(tag: Tag, className: string, ...children: (Node | string)[]): HTMLElementTagNameMap[Tag] {
    const e = document.createElement(tag);
    e.className = className;
    e.append(...children);
    return e;
}

export function svgElement<Tag extends keyof SVGElementTagNameMap>(tag: Tag): SVGElementTagNameMap[Tag] {
    return document.createElementNS("http://www.w3.org/2000/svg", tag);
}
