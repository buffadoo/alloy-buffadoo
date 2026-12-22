module groups
sig Node {}
value sig Group { members: set Node }
var sig voted in Node {}
var sig recorded in Group {}
fact { no voted and no recorded and always (vote or record or stay) }
pred vote { some n: Node - voted | voted' = voted + n and recorded' = recorded }
pred record { recorded' = recorded + Group[voted] and voted' = voted }
pred stay { voted' = voted and recorded' = recorded }
pred recordedAll { Group[Node] in recorded }
assert oneGroup { always lone recorded }
check oneGroup for 2
check oneGroup for 2 but 1 Group
