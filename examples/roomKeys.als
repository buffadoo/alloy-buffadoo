// Who can enter a hotel room, and two designs of the locks. docs/checks.md explains this model.

open util/ordering[Key]

// Entities. Only their relations change over time.
sig Guest { var card: Room -> lone Key }   // the key on the card for each room
sig Room {
  var assignedTo: lone Guest,
  var inside: lone Guest
}
sig Lock { room: disj one Room, var key: lone Key }
one sig Desk { var issued: Room -> one Key }  // the newest key for each room

// A value. The keys are issued in their order. After the last key, the first one is issued again.
sig Key {}
fun keyAfter [k: Key]: Key { k = last implies first else k.next }

fact { Lock.room = Room }

// ---- Coarse: guests and rooms ----

// A guest checks in, enters the room, leaves it and checks out. Guests can only enter their own room.
pred RoomOccupancy {
  no assignedTo and no inside
  always (nothing or some r: Room | checkOut[r] or some g: Guest |
    assign[g, r] or leave[g, r] or (enter[g, r] and r.assignedTo = g))
}
pred assign [g: Guest, r: Room] {
  no r.assignedTo + r.inside
  assignedTo' = assignedTo + r -> g and inside' = inside
}
pred checkOut [r: Room] {
  some r.assignedTo and no r.inside
  assignedTo' = assignedTo - r -> Guest and inside' = inside
}
pred enter [g: Guest, r: Room] {
  no r.inside
  inside' = inside + r -> g and assignedTo' = assignedTo
}
pred leave [g: Guest, r: Room] {
  r.inside = g
  inside' = inside - r -> g and assignedTo' = assignedTo
}
pred nothing { assignedTo' = assignedTo and inside' = inside }

// ---- Detailed: locks, keys and the desk ----

pred initialState {
  no assignedTo and no inside and no card
  all l: Lock | l.key = first and Desk.issued[l.room] = first
}
// The room is assigned to the guest, and the card of the guest has the next key.
pred checkIn [g: Guest, r: Room] {
  assign[g, r]
  let k = keyAfter[Desk.issued[r]] {
    no (Guest - g).card.k & r
    issued' = issued ++ Desk -> r -> k
    card' = card ++ g -> r -> k
  }
}
pred sameKeys { card' = card and issued' = issued }
pred sameLocks { key' = key }
pred otherSteps { sameKeys and sameLocks and (nothing or some g: Guest, r: Room | leave[g, r]) }

// Design 1: the locks have no connection to the desk. A lock opens with its key and with the next key.
// When it is opened with the next key, that key becomes the key of the lock.
pred enterWithCard [g: Guest, l: Lock] {
  enter[g, l.room] and sameKeys
  let k = g.card[l.room] {
    some k and k in l.key + keyAfter[l.key]
    key' = key ++ l -> k
  }
}
pred LocksWithoutConnection {
  initialState
  always (otherSteps
    or (some r: Room | checkOut[r] and sameKeys and sameLocks)
    or some g: Guest | (some r: Room | checkIn[g, r] and sameLocks) or (some l: Lock | enterWithCard[g, l]))
}

// Design 2: the locks are connected to the desk. The lock has the new key from
// check-in until check-out.
pred LocksWithConnection {
  initialState
  always (otherSteps
    or (some l: Lock | checkOut[l.room] and sameKeys and key' = key - l -> Key)
    or some g: Guest, l: Lock |
      (checkIn[g, l.room] and key' = key ++ l -> Desk.issued'[l.room])
      or (enter[g, l.room] and some g.card[l.room] & l.key and sameKeys and sameLocks))
}

// A guest checks in, enters the room, leaves it and checks out.
run Stay {
  LocksWithConnection
  some g: Guest, r: Room | (checkIn[g, r]; enter[g, r]; leave[g, r]; checkOut[r]; always nothing)
} for 3 but 1 Room

// The same questions in regular Alloy, for traces of at most 10 states.
run Enter { LocksWithoutConnection and eventually some inside } for 3 but 1 Room
check WithoutConnectionImpliesRoomOccupancy { LocksWithoutConnection implies RoomOccupancy } for 3 but 1 Room
check WithConnectionImpliesRoomOccupancy { LocksWithConnection implies RoomOccupancy } for 3 but 1 Room
