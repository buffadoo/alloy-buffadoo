import { randomBytes } from 'crypto';

/** The nonce for the inline script of one visualizer page. */
export function createCspNonce(): string {
    return randomBytes(16).toString('base64');
}

/**
 * The Content Security Policy of the visualizer page.
 *
 * Inline styles are required because VS Code adds its own stylesheet to the
 * page without a nonce, because the page sets style attributes while it lays
 * out cards, menus, dialogs and the SVG that it serializes for images, and
 * because the three stylesheets of the page are inlined in it. The rest of the
 * policy keeps an inline style from loading anything or running any script:
 * scripts use only the nonce, images are data URLs of generated graphs and
 * icons, and the page makes no network connections.
 */
export function contentSecurityPolicy(nonce: string): string {
    return [
        "default-src 'none'",
        `script-src 'nonce-${nonce}'`,
        "style-src 'unsafe-inline'",
        "img-src data:",
        "connect-src 'none'",
        "font-src 'none'",
        "object-src 'none'",
        "base-uri 'none'",
        "form-action 'none'",
        "frame-src 'none'",
        "worker-src 'none'"
    ].join('; ');
}
