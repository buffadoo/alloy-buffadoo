// Who can enter a hotel room, and two designs of the locks. docs/checks.md explains this model.

open util/ordering[Key]

// Entities. Only their relations change over time.
sig Guest { var card: Room -> lone Key }   // the key on the card for each room
sig Room {
  var assignedTo: lone Guest,
  var inside: lone Guest
}
sig Lock { room: disj one Room, var key: one Key }
one sig Desk { var issued: Room -> one Key }  // the newest key for each room

// A value. The desk issues the keys in their order, and starts again after the last one.
sig Key {}
fun keyAfter [k: Key]: Key { k = last implies first else k.next }

fact { Lock.room = Room }

// ---- Coarse: guests and rooms ----

// When a room is assigned to a guest, no other guest enters it.
pred RoomAccess {
  no assignedTo and no inside
  always (nothing or some r: Room | checkOut[r] or some g: Guest |
    assign[g, r] or leave[g, r] or (enter[g, r] and r.assignedTo in g))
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
// The desk assigns the room, and puts the next key on the card of the guest.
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
pred otherSteps { sameKeys and sameLocks and (nothing or some r: Room | checkOut[r] or some g: Guest | leave[g, r]) }

// Design 1: the lock has no connection to the desk. It accepts its key and the next key.
// The next key then replaces its key.
pred enterWithCard [g: Guest, l: Lock] {
  enter[g, l.room] and sameKeys
  let k = g.card[l.room] {
    some k and k in l.key + keyAfter[l.key]
    key' = key ++ l -> k
  }
}
pred LocksWithoutConnection {
  initialState
  always (otherSteps or some g: Guest |
    (some r: Room | checkIn[g, r] and sameLocks) or (some l: Lock | enterWithCard[g, l]))
}

// Design 2: the desk sends each new key to the lock.
pred LocksWithConnection {
  initialState
  always (otherSteps or some g: Guest, l: Lock |
    (checkIn[g, l.room] and key' = key ++ l -> Desk.issued'[l.room])
    or (enter[g, l.room] and g.card[l.room] = l.key and sameKeys and sameLocks))
}

// The same questions in regular Alloy, for traces of at most 10 states.
run Enter { LocksWithoutConnection and eventually some inside } for exactly 1 Room, exactly 1 Lock, exactly 2 Guest, exactly 3 Key
check WithoutConnectionImpliesRoomAccess { LocksWithoutConnection implies RoomAccess } for exactly 1 Room, exactly 1 Lock, exactly 2 Guest, exactly 3 Key
check WithConnectionImpliesRoomAccess { LocksWithConnection implies RoomAccess } for exactly 1 Room, exactly 1 Lock, exactly 2 Guest, exactly 3 Key
