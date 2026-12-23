// One group for each set of guests, without a value sig. docs/details.md explains this model.

sig Guest {}
sig Group { guests: some Guest }

// Two groups do not have the same guests.
fact { all disj a, b: Group | a.guests != b.guests }
// There is a group of each guest alone, and of each group with one guest more.
fact { all g: Guest | some a: Group | a.guests = g }
fact { all a: Group, g: Guest | some b: Group | b.guests = a.guests + g }

run AllGroups { #Group = 7 } for exactly 3 Guest, 7 Group, 5 Int
// Without enough groups in the scope there is no instance at all, and Alloy gives no warning.
run TooFewGroups {} for exactly 3 Guest, 6 Group, 5 Int
