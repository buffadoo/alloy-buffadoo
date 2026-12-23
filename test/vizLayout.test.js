// The layout of the cards of the visualizer: node --test test/vizLayout.test.js
const test = require("node:test"), assert = require("node:assert");
const { layoutCards } = require("../out/test/webview/VizLayout.js");

// Numbers that are the same in each run.
function numbers(seed) {
    return () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
}

function randomGraph(seed, count) {
    const next = numbers(seed), sizes = new Map(), edges = [];
    for (let i = 0; i < count; i++)
        sizes.set("n" + i, { w: 80 + Math.floor(next() * 300), h: 30 + Math.floor(next() * 200) });
    for (let i = 0; i < count * 1.3; i++) {
        const from = Math.floor(next() * count), to = Math.floor(next() * count);
        if (from !== to)
            edges.push({ key: "e" + i, from: "n" + from, to: "n" + to, labelSize: { w: 60, h: 18 } });
    }
    return { sizes, edges };
}

const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

const isInside = (card, width, height) =>
    card.x >= -0.01 && card.y >= -0.01 && card.x + card.w <= width + 0.01 && card.y + card.h <= height + 0.01;

function placeOfLabel({ points, label }, { w, h }) {
    return { x: points[label].x - w / 2 + 0.01, y: points[label].y - h / 2 + 0.01, w: w - 0.02, h: h - 0.02 };
}

const seeds = Array.from({ length: 60 }, (_, i) => i + 1);

function layoutOf(seed) {
    const graph = randomGraph(seed, 2 + seed % 25), layout = layoutCards(graph.sizes, graph.edges, 1.2);
    return { ...graph, ...layout, cards: [...layout.places.values()] };
}

test("all cards are inside the drawing and do not overlap", () => {
    for (const seed of seeds) {
        const { sizes, cards, width, height } = layoutOf(seed);
        assert.strictEqual(cards.length, sizes.size);
        assert.ok(cards.every(card => isInside(card, width, height)), "inside, seed " + seed);
        assert.ok(!cards.some((a, i) => cards.slice(i + 1).some(b => overlap(a, b))), "overlap, seed " + seed);
    }
});

test("each arrow has a place for its label", () => {
    for (const seed of seeds) {
        const { edges, routes, cards } = layoutOf(seed);
        for (const { key, labelSize } of edges) {
            const label = placeOfLabel(routes.get(key), labelSize);
            assert.ok(!cards.some(card => overlap(card, label)), "label, seed " + seed);
        }
    }
});

test("an arrow goes down, and an arrow back goes up", () => {
    const sizes = new Map([["a", { w: 100, h: 40 }], ["b", { w: 100, h: 40 }]]), labelSize = { w: 50, h: 18 };
    const { places, routes } = layoutCards(sizes, [{ key: "down", from: "a", to: "b", labelSize }, { key: "up", from: "b", to: "a", labelSize }], 1);
    assert.ok(places.get("a").y < places.get("b").y);
    assert.notDeepStrictEqual(routes.get("down").points, routes.get("up").points);
});

test("a large graph is laid out within a second", () => {
    const { sizes, edges } = randomGraph(7, 200), start = Date.now();
    layoutCards(sizes, edges, 1.2);
    assert.ok(Date.now() - start < 1000, Date.now() - start + " ms");
});

test("a graph with many arrows for its cards is laid out within two seconds", () => {
    const next = numbers(3), sizes = new Map(), edges = [];
    for (let i = 0; i < 64; i++)
        sizes.set("n" + i, { w: 130, h: 40 });
    for (let i = 0; i < 700; i++)
        edges.push({ key: "e" + i, from: "n" + Math.floor(next() * 32), to: "n" + (32 + Math.floor(next() * 32)), labelSize: { w: 50, h: 18 } });
    const start = Date.now();
    layoutCards(sizes, edges, 1.2);
    assert.ok(Date.now() - start < 2000, Date.now() - start + " ms");
});
