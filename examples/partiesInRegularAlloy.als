// A sig with one atom for each set of guests, without a value sig.

sig Guest {}
sig Party { guests: some Guest }

// Two parties do not have the same guests.
fact { all disj a, b: Party | a.guests != b.guests }
// There is a party of each guest alone, and of each party with one guest more.
fact { all g: Guest | some p: Party | p.guests = g }
fact { all p: Party, g: Guest | some q: Party | q.guests = p.guests + g }

run AllParties { #Party = 7 } for exactly 3 Guest, 7 Party, 5 Int
// Without enough parties in the scope there is no instance at all, and Alloy gives no warning.
run TooFewParties {} for exactly 3 Guest, 6 Party, 5 Int
