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
    const cell = textSpan("", "value");
    const isPlain = !variable.isSig && values.length === 1;
    cell.append(isPlain ? "" : "{");
    values.forEach((value, i) =>
        cell.append(i > 0 ? ", " : "", textSpan(value, added.includes(value) ? "added" : "")));
    cell.append(isPlain ? "" : "}");
    if (removed.length > 0)
        cell.append(textSpan("\u00a0\u00a0" + (values.length <= 1 ? "was " : "without ") + removed.join(", "), "removed"));
    return cell;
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
