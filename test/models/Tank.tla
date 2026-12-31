---- MODULE Tank ----
\* A tank that one or two pumps fill, and that can be emptied. The steps get
\* their values in \A and in =>.
EXTENDS Naturals
VARIABLES level

Init == level = 0
Fill == level < 3 /\ \A pump, other \in {1, 2} : level' = level + 1
Empty == (level > 0 => level' = 0) /\ level > 0
Spec == Init /\ [][Fill \/ Empty]_level /\ WF_level(Fill)

IsWithinLimit == level <= 3
IsNeverFull == level < 3
BecomesFull == <>(level = 3)
====
