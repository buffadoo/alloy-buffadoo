// A guest stays in a hotel room, and the room is cleaned after the stay. Each step stands for one hour.
// The question is whether a stay fits in a number of hours. docs/checks.md explains this model.

sig Guest {}
one sig Room { var guest: lone Guest, var isDirty: lone Room }

// step: A guest checks in.
pred checkIn frame auto {
  no Room.guest and no Room.isDirty
  some Room.guest'
}

// step: The guest checks out and leaves a dirty room.
pred checkOut frame auto {
  some Room.guest and no Room.guest'
  Room.isDirty' = Room
}

// step: The room is cleaned.
pred clean frame auto {
  some Room.isDirty and no Room.isDirty'
}

// step: An hour passes in which nothing changes.
pred hourPasses frame auto {}

fact {
  no Room.guest and no Room.isDirty
  always (checkIn or checkOut or clean or hourPasses)
}

// The guest checks out at most 4 hours after checking in. The room is clean at most 2 hours after that.
run ShortStay { checkIn and within 4 (checkOut and within 2 clean) } for 3 but 8 steps expect 1

// The guest stays for more than 4 hours.
run LongStay { checkIn and not within 4 checkOut and eventually checkOut } for 3 but 8 steps expect 1
