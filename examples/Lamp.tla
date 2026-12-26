---- MODULE Lamp ----
\* A lamp with a button. The lamp can break, and then it stays dark.
EXTENDS Naturals
CONSTANT MaxPresses
VARIABLES status, presses

Init == status = "off" /\ presses = 0

Press ==
  /\ status # "broken"
  /\ presses < MaxPresses
  /\ status' = IF status = "off" THEN "on" ELSE "off"
  /\ presses' = presses + 1

Break ==
  /\ status' = "broken"
  /\ UNCHANGED presses

Spec == Init /\ [][Press \/ Break]_<<status, presses>>

\* The lamp is on only after somebody pressed the button.
OnAfterPress == status = "on" => presses > 0

IsOff == status = "off"
====
