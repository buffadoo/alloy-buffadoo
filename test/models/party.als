// At a party of 18 people, 4 people all know each other or 4 people are all strangers. This check takes very long.
sig Person { knows: set Person }
fact { knows = ~knows and no iden & knows }
check {
    some disj a, b, c, d: Person | (b + c + d) in a.knows and (c + d) in b.knows and d in c.knows
        or no (b + c + d) & a.knows and no (c + d) & b.knows and d not in c.knows
} for exactly 18 Person
