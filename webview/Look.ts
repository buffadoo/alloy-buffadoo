// The modern look replaces the menu bar, the buttons with images and the
// overview of the trace of Java's Alloy. The extension keeps the choice in the
// settings of VS Code.
export function isModern(): boolean {
    return document.body.classList.contains("modern");
}
