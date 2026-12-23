// A value sig with one atom for each set of guests. docs/checks.md explains this model.

sig Guest {}
value sig Group { guests: some Guest }

run AllGroups { #Group = 7 } for exactly 3 Guest, 5 Int
check GroupOfTwoGuestsExists { all disj a, b: Guest | one Group[a + b] } for exactly 3 Guest
