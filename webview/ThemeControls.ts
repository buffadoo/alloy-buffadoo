// The controls of the options in the theme panel.
import { textSpan } from "./Elements";
import { contextOf } from "./JavaDrawing";
import { labelNodes } from "./SwingLabel";
import type { ThemeCheckbox, ThemeCombo, ThemeControl, ThemeSpinner } from "./View";

/** Sends what the user does with a control to the server. */
export type ControlAction = (action: string, choice?: { [name: string]: unknown }) => void;

export function controlElement(control: ThemeControl, send: ControlAction): HTMLElement {
    switch (control.kind) {
        case "label": return labelOf(control.text);
        case "text": return textInput(control.text, control.enabled, send);
        case "combo": return comboBox(control, send);
        case "checkbox": return checkbox(control, send);
        case "spinner": return spinner(control, send);
    }
}

function labelOf(text: string): HTMLElement {
    const span = textSpan("", "label");
    span.append(...labelNodes(text));
    return span;
}

// Java stores the text on Enter and when the field loses the focus.
function textInput(text: string, isEnabled: boolean, send: ControlAction): HTMLElement {
    const input = document.createElement("input");
    input.type = "text";
    input.value = text;
    input.disabled = !isEnabled;
    let sent = text;
    const store = () => {
        if (input.value !== sent) {
            sent = input.value;
            send("themeText", { text: input.value });
        }
    };
    input.addEventListener("keydown", ev => { if (ev.key === "Enter") store(); });
    input.addEventListener("blur", store);
    return input;
}

function comboBox(combo: ThemeCombo, send: ControlAction): HTMLElement {
    const box = textSpan("", "combo"), icon = comboIcon(combo), select = document.createElement("select");
    select.disabled = !combo.enabled;
    for (const item of combo.items) {
        const option = document.createElement("option");
        option.textContent = item;
        select.appendChild(option);
    }
    // Java's null item, "Inherit", is the first item.
    select.selectedIndex = combo.selected < 0 ? (combo.items[0] === "Inherit" ? 0 : -1) : combo.selected;
    select.addEventListener("change", () => send("themeSelect", { item: select.selectedIndex }));
    box.append(...(icon ? [icon] : []), select);
    return box;
}

// The icon of the selected item of a combo box: the color in the
// palette or the line of a style. A shape has only its name.
function comboIcon({ icon, iconColor }: ThemeCombo): HTMLElement | null {
    const name = icon.substring(6);
    if (icon.startsWith("color ")) {
        const square = textSpan("", "icon");
        square.style.background = iconColor;
        square.title = name;
        return square;
    }
    return icon.startsWith("style ") ? lineIcon(name) : null;
}

function lineIcon(style: string): HTMLElement {
    const canvas = document.createElement("canvas");
    canvas.width = 24;
    canvas.height = 14;
    const ctx = contextOf(canvas);
    ctx.lineWidth = style === "bold" ? 3 : 1;
    ctx.setLineDash(style === "dashed" ? [5, 3] : style === "dotted" ? [1, 3] : []);
    ctx.beginPath();
    ctx.moveTo(1, 7);
    ctx.lineTo(23, 7);
    ctx.stroke();
    return canvas;
}

function checkbox({ text, enabled, state }: ThemeCheckbox, send: ControlAction): HTMLElement {
    const mark = state.endsWith("_ON") || state === "ON" ? "☑" : "☐";
    const span = textSpan(mark + (text ? " " + text : ""),
        "check" + (state.startsWith("INH") ? " inherited" : "") + (enabled ? "" : " disabled"));
    span.title = state;
    if (enabled)
        span.addEventListener("click", () => send("themeClick"));
    return span;
}

function spinner({ value, enabled }: ThemeSpinner, send: ControlAction): HTMLElement {
    const input = document.createElement("input"), highest = 999;
    input.type = "number";
    input.min = "0";
    input.max = String(highest);
    input.value = String(value);
    input.disabled = !enabled;
    input.addEventListener("change", () =>
        send("themeValue", { value: Math.max(0, Math.min(highest, parseInt(input.value, 10) || 0)) }));
    return input;
}
