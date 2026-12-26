---- MODULE Light ----
\* A light that is on or off, until the lamp breaks.
EXTENDS Naturals
VARIABLES light, broken
vars == <<light, broken>>

Init == light = "off" /\ broken = FALSE
Change == ~broken /\ light' = (IF light = "off" THEN "on" ELSE "off") /\ broken' = broken
Break == ~broken /\ broken' = TRUE /\ light' = light

\* The light changes again and again.
KeepsChanging == Init /\ [][Change]_vars /\ WF_vars(Change)
\* The light can also stop changing, and the lamp can break.
MayStop == Init /\ [][Change \/ Break]_vars

\* n starts at 0 and counts the changes of the light, up to three.
Changes(n) == n = 0 /\ [][n' = (IF n < 3 THEN n + 1 ELSE 3) /\ light' # light]_<<light, n>>

CatchesUp == \EE n : Changes(n) /\ [] \EE m : Changes(m) /\ <>(m = n)
StopsLater == \AA n : Changes(n) => <> \EE m : Changes(m) /\ [](m < 3)
NoThreeChanges == \EE n : Changes(n) /\ ~\EE m : Changes(m) /\ <>(m = 3)

AtMostOne == \EE n : Changes(n) /\ [](n < 2)
AtMostTwo == \EE n : Changes(n) /\ [](n < 3)
OneChangeMore == AtMostOne -+-> AtMostTwo
NoChangeMore == AtMostOne -+-> AtMostOne
====
