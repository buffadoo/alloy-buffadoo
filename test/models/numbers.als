open util/integer

sig Node { next: lone Node }

pred reaches[from, to: Node] {
  from = to or (some from.next and reaches[from.next, to])
}

run recursion { some disj a, b: Node | reaches[a, b] }
run overflow { some i: Int | i > 0 and plus[i, 1] < 0 }
