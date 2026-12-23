import type { RowItem } from "./RowItem";

function numberItems(row: RowItem[]): void {
    row.forEach((item, i) => item.at = i);
}

// The number of pairs of lines from a row to the row below it that cross. The
// lines are counted from left to right, in a Fenwick tree of their lower ends,
// so that a graph with many arrows does not compare each line with all others.
function crossings(upper: RowItem[]): number {
    const ends = upper.flatMap(item => item.down.map(other => other.at).sort((a, b) => a - b));
    const tree = new Int32Array(Math.max(0, ...ends.map(end => end + 1)) + 1);
    let count = 0;
    ends.forEach((end, seen) => {
        let notToTheRight = 0;
        for (let i = end + 1; i > 0; i -= i & -i)
            notToTheRight += tree[i];
        count += seen - notToTheRight;
        for (let i = end + 1; i < tree.length; i += i & -i)
            tree[i]++;
    });
    return count;
}

/** The order of the items in each row. */
export class RowOrder {
    private static readonly rounds = 12;

    constructor(private readonly rows: RowItem[][]) {
        rows.forEach(numberItems);
    }

    // Orders the items of each row by the average place of the items they are
    // connected to, down and up in turn, and gives the rows with the fewest crossings.
    withFewestCrossings(): RowItem[][] {
        let best = this.copyOfRows(), fewest = this.countCrossings();
        for (let round = 0; round < RowOrder.rounds && fewest > 0; round++) {
            this.sortByItemsOn(round % 2 === 0 ? "up" : "down");
            const count = this.countCrossings();
            if (count < fewest) {
                fewest = count;
                best = this.copyOfRows();
            }
        }
        best.forEach(numberItems);
        return best;
    }

    private copyOfRows(): RowItem[][] {
        return this.rows.map(row => [...row]);
    }

    private countCrossings(): number {
        return this.rows.reduce((sum, row) => sum + crossings(row), 0);
    }

    private sortByItemsOn(side: "up" | "down"): void {
        for (const row of side === "up" ? this.rows : this.rows.toReversed()) {
            for (const item of row)
                item.averageAt = item.averageIndexOf(side);
            row.sort((a, b) => a.averageAt - b.averageAt);
            numberItems(row);
        }
    }
}
