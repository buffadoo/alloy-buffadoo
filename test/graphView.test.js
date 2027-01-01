const assert = require('node:assert');
const { test } = require('node:test');
const { GraphView } = require('../out/test/webview/GraphView.js');

const paneSize = { clientWidth: 324, clientHeight: 564 };

/** A view of one graph, and the place and the scale that it gives the graph. */
function viewOf(height, traceValues, view = new GraphView()) {
    const world = { style: {} };
    view.panes = [{ world, traceValues, div: { ...paneSize, style: {} } }];
    view.drawing = { width: GraphView.readableWidth(paneSize.clientWidth), height };
    view.show(paneSize);
    return { view, place: () => world.style.transform };
}

test('values of a trace that are higher than the pane stay readable and scroll between their top and bottom', () => {
    const { view, place } = viewOf(1000, {});
    assert.strictEqual(place(), 'translate(12px, 52px) scale(0.9)');
    view.scroll({ x: 0, y: -100 });
    assert.strictEqual(place(), 'translate(12px, -48px) scale(0.9)');
    view.scroll({ x: 0, y: -5000 });
    assert.strictEqual(place(), 'translate(12px, -348px) scale(0.9)');
    assert.ok(view.isFitted);
    view.scrollToTop();
    view.show(paneSize);
    assert.strictEqual(place(), 'translate(12px, 52px) scale(0.9)');
});

test('a graph without values of a trace is shown completely, and the wheel moves it', () => {
    const { view, place } = viewOf(1000, undefined);
    assert.match(place(), /scale\(0\.5\)$/);
    view.scroll({ x: 0, y: -10 });
    assert.match(place(), /, 42px\) scale\(0\.5\)$/);
    assert.ok(!view.isFitted);
});

test('a graph that is always readable scrolls to what a step changes', () => {
    const { view, place } = viewOf(1000, undefined, new GraphView(20, true));
    assert.strictEqual(place(), 'translate(12px, 20px) scale(0.9)');
    view.reveal(100, 300);
    assert.strictEqual(place(), 'translate(12px, 20px) scale(0.9)');
    view.reveal(800, 1000);
    assert.strictEqual(place(), 'translate(12px, -348px) scale(0.9)');
    view.reveal(0, 1000);
    assert.strictEqual(place(), 'translate(12px, 20px) scale(0.9)');
});
