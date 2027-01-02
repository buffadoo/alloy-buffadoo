const test = require("node:test"), assert = require("node:assert");
const { contentSecurityPolicy, createCspNonce } = require("../out/test/visualizer/webviewCsp.js");

test("makes a fresh nonce of each page", () => {
    const first = createCspNonce(), second = createCspNonce();
    assert.match(first, /^[A-Za-z0-9+/]+=*$/);
    assert.ok(first.length >= 16);
    assert.notStrictEqual(first, second);
});

test("allows the script only through the nonce and nothing else", () => {
    const nonce = "abc123", policy = contentSecurityPolicy(nonce);
    assert.ok(policy.includes(`script-src 'nonce-${nonce}'`));
    assert.ok(policy.includes("default-src 'none'"));
    assert.ok(!policy.includes("script-src 'unsafe-inline'"));
    assert.ok(!policy.includes("script-src 'self'"));
});

test("allows the inline styles of the page, its data images and no network", () => {
    const policy = contentSecurityPolicy("abc123");
    assert.ok(policy.includes("style-src 'unsafe-inline'"));
    assert.ok(policy.includes("img-src data:"));
    assert.ok(policy.includes("connect-src 'none'"));
    assert.ok(policy.includes("object-src 'none'"));
    assert.ok(policy.includes("base-uri 'none'"));
    assert.ok(policy.includes("form-action 'none'"));
});
