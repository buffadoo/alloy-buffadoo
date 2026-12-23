import type { TextPane } from "./View";

/** A row of a table: the line above it, its lines, and its text without the widths of the columns. */
interface TableRow {
    separator: string;
    lines: string[];
    text: string;
    isMarked: boolean;
}

/** A table of the Table view. The first row is the header, which has all atoms of a sig that is shown on one line. */
interface TextTable {
    rows: TableRow[];
    bottom: string;
}

function tableOf(text: string): TextTable {
    const lines = text.replace(/\n$/, "").split("\n"), rows: TableRow[] = [];
    for (const line of lines.slice(0, -1))
        if (rows.length === 0 || line.startsWith("├"))
            rows.push({ separator: line, lines: [], text: "", isMarked: false });
        else
            rows[rows.length - 1].lines.push(line);
    for (const row of rows)
        row.text = row.lines.join("\n").replace(/─+/g, "─").replace(/ *│ */g, "│");
    return { rows, bottom: lines[lines.length - 1] };
}

function tablesOf({ text }: TextPane): Map<string, TextTable> {
    const tables = text.split("\n\n").map(tableOf).filter(({ rows }) => rows.length > 0);
    return new Map(tables.map(table => [table.rows[0].text.split("│")[1]?.trim() ?? "", table]));
}

// The tables with the rows that the other state does not have, below their
// headers. A table without such a row stays when the other state has one.
function changedTables(tables: Map<string, TextTable>, others: Map<string, TextTable>): TextTable[] {
    const newRows = (table: TextTable | undefined, other: TextTable | undefined) => {
        const same = new Set(other?.rows.map(row => row.text));
        return table?.rows.filter(row => !same.has(row.text)) ?? [];
    };
    return [...tables].flatMap(([name, table]) => {
        const other = others.get(name), rows = newRows(table, other), [header] = table.rows;
        if (rows.length === 0 && newRows(other, table).length === 0)
            return [];
        const shown = rows.includes(header) ? rows : [header, ...rows];
        return [{ ...table, rows: shown.map(row => ({ ...row, isMarked: rows.includes(row) })) }];
    });
}

function paneOf(tables: TextTable[], marksRows: boolean): TextPane {
    const highlights: [number, number][] = [];
    let text = "";
    for (const { rows, bottom } of tables) {
        text += text ? "\n" : "";
        for (const { separator, lines, isMarked } of rows) {
            text += separator + "\n";
            const start = text.length;
            text += lines.join("\n") + "\n";
            if (marksRows && isMarked)
                highlights.push([start, text.length - 1]);
        }
        text += bottom + "\n";
    }
    return { text, wrap: false, highlights };
}

/**
 * The tables before and after a step with only the rows that the step changes:
 * the old values before it, and the new ones, marked, after it. The panes stay
 * as they are when no row changes.
 */
export function panesWithChangedRows(panes: TextPane[]): TextPane[] {
    if (panes.length !== 2)
        return panes;
    const [before, after] = panes.map(tablesOf);
    const changed = [changedTables(before, after), changedTables(after, before)];
    return changed.every(tables => tables.length === 0) ? panes : changed.map((tables, i) => paneOf(tables, i === 1));
}
