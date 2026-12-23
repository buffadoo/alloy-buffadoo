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

export function textDiv(text: string): HTMLDivElement {
    const div = document.createElement("div");
    div.className = "stepText";
    div.append(text);
    return div;
}

export function group(className: string, children: (Node | string)[]): HTMLDivElement {
    const div = document.createElement("div");
    div.className = className;
    div.append(...children);
    return div;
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
