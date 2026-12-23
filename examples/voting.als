// Nodes vote, and the group of the nodes that voted is recorded.
// docs/checks.md explains the value sig of this model.

sig Node {}
value sig Group { members: set Node }

var sig voted in Node {}
var sig recorded in Group {}

pred start { no voted and no recorded }
pred vote { some n: Node - voted | voted' = voted + n and recorded' = recorded }
pred record { recorded' = recorded + Group[voted] and voted' = voted }
pred stay { voted' = voted and recorded' = recorded }
fact { start and always (vote or record or stay) }

pred everyoneIsRecorded { Group[Node] in recorded }

run RecordEveryone { eventually everyoneIsRecorded } for exactly 3 Node
check SameMembersSameGroup { all disj a, b: Group | a.members != b.members } for exactly 3 Node
check OnlyVotersAreRecorded { always recorded.members in voted } for exactly 3 Node
check OneGroupIsRecorded { always lone recorded } for exactly 3 Node
// With one group this check misses the counterexample, and Alloy gives a warning.
check TooFewGroups { always lone recorded } for exactly 3 Node, 1 Group
