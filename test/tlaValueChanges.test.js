const test = require("node:test"), assert = require("node:assert");
const { TlaValue, shortTextOf, splitOutsideBrackets } = require("../out/test/webview/TlaValue.js");
const { changedParts, changedPartsOfVariable, partsChangedByStep } = require("../out/test/webview/TlaValueChanges.js");

const short = text => new TlaValue(text).shortText;
const changes = (before, after) => changedParts(new TlaValue(before), new TlaValue(after))
    .map(({ path, before, after }) => [path.join(""), before.map(value => value.shortText), after.map(value => value.shortText)]);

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
    assert.deepStrictEqual(changes("[a |-> 1, b |-> <<1, 2>>]", "[a |-> 1, b |-> <<1, 3>>]"), [[".b[2]", ["2"], ["3"]]]);
    assert.deepStrictEqual(changes('("p" :> 0 @@ "q" :> 1)', '("p" :> 2 @@ "q" :> 1)'), [['["p"]', ["0"], ["2"]]]);
    assert.deepStrictEqual(changes("1", "1"), []);
});

test("an element of a set keeps its key", () => {
    const room = (id, state) => `[id |-> "${id}", state |-> "${state}"]`;
    assert.deepStrictEqual(changes(`{${room("r1", "free")}, ${room("r2", "free")}}`, `{${room("r1", "taken")}, ${room("r2", "free")}}`),
        [[' "r1".state', ['"free"'], ['"taken"']]]);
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
    const changesOf = (before, after) => changedPartsOfVariable(before, after).map(({ path, before, after, hasElements }) =>
        [path.join(""), before.map(({ text }) => text), after.map(({ text }) => text), hasElements]);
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
    assert.deepStrictEqual(partsChangedByStep({ values: [now, other], added: [now], removed: [old] }).map(({ path }) => path.join("")), [' "r1".state']);
});
