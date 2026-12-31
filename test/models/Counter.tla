---- MODULE Counter ----
\* A counter without a limit, so that a check has no end.
EXTENDS Naturals
VARIABLE count
Spec == count = 0 /\ [][count' = count + 1]_count
IsNumber == count >= 0
====
