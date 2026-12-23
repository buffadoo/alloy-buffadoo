// Groups of guests check in at a hotel. docs/checks.md explains this model.

sig Guest {}
value sig Group { guests: some Guest }
sig Room { var group: lone Group }  // the group that stays in the room

pred checkIn [g: Group, r: Room] {
  no r.group and no g.guests & Room.group.guests
  group' = group + r -> g
}
pred checkOut [r: Room] { some r.group and group' = group - r -> Group }
pred nothing { group' = group }
pred Hotel { no group and always (nothing or some r: Room | checkOut[r] or some g: Group | checkIn[g, r]) }

// Alice and Bob check in together, check out, and come back later.
run SameGroupComesBack {
  Hotel
  some disj alice, bob: Guest, room: Room |
    (checkIn[Group[alice + bob], room]; checkOut[room]; checkIn[Group[alice + bob], room]; always nothing)
} for exactly 3 Guest, 2 Room

// Alice comes with Bob, and later with Carol. These are two groups.
run GuestComesBackInOtherGroup {
  Hotel
  some disj alice, bob, carol: Guest, room: Room |
    (checkIn[Group[alice + bob], room]; checkOut[room]; checkIn[Group[alice + carol], room]; always nothing)
} for exactly 3 Guest, 2 Room

check NoGuestInTwoRooms {
  Hotel implies always all disj r, s: Room | no r.group.guests & s.group.guests
} for exactly 3 Guest, 2 Room

// There is one group for each set of guests, which is seven groups for three guests.
check ThreeGuestsHaveSevenGroups { #Group = 7 } for exactly 3 Guest, 1 Room, 5 Int
check SameGuestsAreSameGroup { all g, h: Group | g.guests = h.guests implies g = h } for exactly 3 Guest, 1 Room
