const test = require("node:test"), assert = require("node:assert");
const { TlaValue, shortTextOf, splitOutsideBrackets } = require("../out/test/webview/TlaValue.js");
const { changeByStep, changeOfVariable, changedParts } = require("../out/test/webview/TlaValueChanges.js");
const { TlaTraceValues } = require("../out/test/webview/TlaTraceValues.js");
const { TlaValuePair } = require("../out/test/webview/TlaValuePair.js");
const { TlaStepValues } = require("../out/test/webview/TlaStepValues.js");

const noTrace = new TlaTraceValues([]), textOf = path => path.join("/");
const short = text => new TlaValue(text).shortText;
const changes = (before, after) => changedParts(new TlaValue(before), new TlaValue(after), noTrace)
    .map(({ path, before, after }) => [textOf(path), before.map(value => value.shortText), after.map(value => value.shortText)]);

test("brackets and strings are not divided", () => {
    assert.deepStrictEqual(splitOutsideBrackets('1, {2, 3}, "a, }", <<4, [x |-> 5, y |-> 6]>>', ", "), ["1", "{2, 3}", '"a, }"', "<<4, [x |-> 5, y |-> 6]>>"]);
    assert.deepStrictEqual(splitOutsideBrackets("", ", "), []);
});

test("a short value has no parts inside its parts", () => {
    assert.strictEqual(short('[id |-> "b1", slots |-> {[x |-> 1]}, places |-> <<>>]'), '[id |-> "b1", slots |-> {\u2026}, places |-> <<>>]');
    assert.strictEqual(short("(1 :> <<2, 3>> @@ 2 :> <<>>)"), "(1 :> <<\u2026>> @@ 2 :> <<>>)");
    assert.strictEqual(short('<<[id |-> "b1", slots |-> {1}]>>'), '<<[id |-> "b1", slots |-> {\u2026}]>>');
    assert.strictEqual(short('"[a"'), '"[a"');
});

test("a record, function and sequence show the part that changes", () => {
    assert.deepStrictEqual(changes("[a |-> 1, b |-> <<1, 2>>]", "[a |-> 1, b |-> <<1, 3>>]"), [["b/2", ["2"], ["3"]]]);
    assert.deepStrictEqual(changes('("p" :> 0 @@ "q" :> 1)', '("p" :> 2 @@ "q" :> 1)'), [['"p"', ["0"], ["2"]]]);
    assert.deepStrictEqual(changes("1", "1"), []);
});

test("an element of a set keeps its key", () => {
    const room = (id, state) => `[id |-> "${id}", state |-> "${state}"]`;
    assert.deepStrictEqual(changes(`{${room("r1", "free")}, ${room("r2", "free")}}`, `{${room("r1", "taken")}, ${room("r2", "free")}}`),
        [['id: "r1"/state', ['"free"'], ['"taken"']]]);
    assert.deepStrictEqual(changes(`{${room("r1", "free")}}`, "{}"), [["", [room("r1", "free")], []]]);
    assert.deepStrictEqual(changes("{1, 2}", "{2, 3}"), [["", ["1"], ["3"]]]);
});

test("records without a key are other elements", () => {
    assert.deepStrictEqual(changes("{[a |-> 1, b |-> 1], [a |-> 1, b |-> 2]}", "{[a |-> 1, b |-> 1], [a |-> 1, b |-> 3]}"),
        [["", ["[a |-> 1, b |-> 2]"], ["[a |-> 1, b |-> 3]"]]]);
});

test("a sequence shows the elements that it lost and got", () => {
    assert.deepStrictEqual(changes("<<1, 2, 3>>", "<<2, 3>>"), [["", ["1"], []]]);
    assert.deepStrictEqual(changes("<<1>>", "<<1, 1>>"), [["", [], ["1"]]]);
});

test("a variable has the elements of a set, or one value", () => {
    const changesOf = (before, after) => changeOfVariable(before, after, noTrace).changes.map(({ path, before, after, hasElements }) =>
        [textOf(path), before.map(({ text }) => text), after.map(({ text }) => text), hasElements]);
    assert.deepStrictEqual(changesOf(["{}"], ["1"]), [["", [], ["1"], true]]);
    assert.deepStrictEqual(changesOf(["1", "2"], ["2"]), [["", ["1"], [], true]]);
    assert.deepStrictEqual(changesOf(["0"], ["1"]), [["", ["0"], ["1"], false]]);
    assert.strictEqual(shortTextOf("[a |-> {1}], 2"), "[a |-> {\u2026}], 2");
});

test("a flat value has no parts inside its parts", () => {
    assert.deepStrictEqual(["1", "[x |-> 0, y |-> <<>>]", "{[x |-> 0]}"].map(text => new TlaValue(text).isFlat), [true, true, false]);
});

test("the only changed element of a set keeps its key", () => {
    const [old, now] = ["free", "taken"].map(state => `[id |-> "r1", state |-> "${state}"]`), other = '[id |-> "r2", state |-> "free"]';
    assert.deepStrictEqual(changeByStep({ name: "rooms", values: [now, other], added: [now], removed: [old] }, noTrace).changes.map(({ path }) => textOf(path)), ['id: "r1"/state']);
});

const board = (id, state) => `[id |-> "${id}", state |-> "${state}"]`;
const states = [[board("b1", "new"), board("b2", "old")], [board("b1", "old"), board("b2", "old")], [board("b2", "old")]].map(values => [{ name: "boards", values }]);

test("the key of a record is distinct in each set of the trace", () => {
    const values = new TlaTraceValues(states);
    assert.strictEqual(values.keyOf(new TlaValue(board("b3", "new"))), "id");
    assert.deepStrictEqual([values.isSet("boards"), values.isSet("other")], [true, false]);
    assert.strictEqual(new TlaTraceValues([states[2]]).keyOf(new TlaValue(board("b2", "old"))), undefined);
});

test("the only element of a set keeps its key", () => {
    const { changes } = changeByStep({ name: "boards", values: [board("b2", "new")], added: [board("b2", "new")], removed: [board("b2", "old")] }, new TlaTraceValues(states));
    assert.deepStrictEqual(changes.map(({ path }) => textOf(path)), ['id: "b2"/state']);
});

// The rows of both cards: the place, the value before and after the step, and a mark at a changed value.
const rowsOf = (pair, place = "") => [
    ...(pair.key ? [[place + pair.key, pair.keyPair(pair.key)]] : []).map(rowOf),
    ...(pair.isOnOneLine ? [rowOf([place, pair])] : pair.parts.flatMap(({ name, pair }) => rowsOf(pair, place + name + "/")))];
const rowOf = ([place, pair]) => [place, pair.before?.text, pair.after?.text, ...(pair.isChanged ? ["changed"] : [])];
const pairOf = (before, after, step = new TlaStepValues(new TlaTraceValues(states))) => new TlaValuePair(new TlaValue(before), new TlaValue(after), step);

test("both values of a step have the same rows, and each changed value has a mark", () => {
    const pair = pairOf(`{${board("b1", "new")}, ${board("b2", "old")}}`, `{${board("b1", "old")}, ${board("b2", "old")}}`);
    assert.deepStrictEqual(rowsOf(pair), [
        ['id: "b1"/id', '"b1"', '"b1"'], ['id: "b1"/state/', '"new"', '"old"', "changed"],
        ['id: "b2"/id', '"b2"', '"b2"'], ['id: "b2"/state/', '"old"', '"old"']]);
});

test("a record that moves has a mark at its key and at the values that it did not have before", () => {
    const place = text => `[board |-> <<${text}>>, id |-> 1]`;
    const stepOf = state => new TlaStepValues(new TlaTraceValues([...states, [{ name: "boards", values: [board("b1", state)] }, { name: "place", values: [place("")] }], [{ name: "boards", values: ["{}"] }, { name: "place", values: [place(board("b1", "old"))] }]]), 3, 4);
    const rows = state => rowsOf(pairOf(place(""), place(board("b1", "old")), stepOf(state)));
    const moved = [["board/1/id", undefined, '"b1"', "changed"], ["board/1/state/", undefined, '"old"'], ["id/", "1", "1"]];
    assert.deepStrictEqual(rows("old"), moved);
    assert.deepStrictEqual(rows("new"), moved.with(1, [...moved[1], "changed"]));
});

test("a new part of a moved record is changed, also when another record has an equal part", () => {
    const withSlots = (id, slots) => `[id |-> "${id}", slots |-> {${slots}}]`, slots = '[kind |-> "a", place |-> 1], [kind |-> "b", place |-> 2]';
    const all = [[{ name: "boards", values: [withSlots("b1", ""), withSlots("b2", slots)] }], [{ name: "boards", values: [withSlots("b2", slots)] }, { name: "done", values: [withSlots("b1", slots)] }]];
    const rows = rowsOf(pairOf("{}", `{${withSlots("b1", slots)}}`, new TlaStepValues(new TlaTraceValues(all), 0, 1)));
    assert.deepStrictEqual(rows.map(row => row[3]), rows.map(() => "changed"));
});
