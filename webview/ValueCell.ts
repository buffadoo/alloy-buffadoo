import { textSpan } from "./Elements";
import { isChanged } from "./TraceSteps";
import type { StateVariable } from "./View";

// A sig with more atoms than this shows only the atoms that it got and lost.
const longValue = 4;

/** The value of a variable, with what the step to the state added and removed. */
export function valueCell(variable: StateVariable): HTMLElement {
    const { values, added, removed } = variable;
    if (isChanged(variable) && values.length > longValue)
        return longChangeCell(variable);
    const cell = textSpan("", "value"), [open, close] = !variable.isSig && values.length === 1 ? ["", ""] : ["{", "}"];
    cell.append(open, ...values.flatMap((value, i) => [i > 0 ? ", " : "", textSpan(value, added.includes(value) ? "added" : "")]), close);
    if (removed.length > 0)
        cell.append(removedSpan(variable));
    return cell;
}

function removedSpan({ values, removed }: StateVariable): HTMLElement {
    return textSpan("\u00a0\u00a0" + (values.length <= 1 ? "was " : "without ") + removed.join(", "), "removed");
}

function longChangeCell({ values, added, removed }: StateVariable): HTMLElement {
    const cell = textSpan("", "value");
    if (added.length > 0)
        cell.append(textSpan("+ " + added.join(", ") + "\u00a0\u00a0", "added"));
    if (removed.length > 0)
        cell.append(textSpan("\u2212 " + removed.join(", ") + "\u00a0\u00a0", "removed"));
    cell.append(textSpan("now " + values.length, "count"));
    return cell;
}
