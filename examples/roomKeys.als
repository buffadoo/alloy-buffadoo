// Guests of a hotel open their room with a key card. docs/checks.md explains this model.

open util/ordering[Key]

// Entities. Only their relations change over time.
sig Guest { var card: lone Card }
sig Card { var room: lone Room, var key: lone Key }
sig Room {
  var assignedTo: lone Guest,
  var inside: lone Guest
}
sig Lock { installedIn: disj one Room, var currentKey: lone Key }
one sig Desk { var issued: Room -> one Key }  // the newest key for each room

// A value. The keys are issued in their order. After the last key, the first one is issued again.
sig Key {}
fun keyAfter [k: Key]: Key { k = last implies first else k.next }

fact { Lock.installedIn = Room }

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
  no assignedTo and no inside and no card and no room and no key
  all l: Lock | l.currentKey = first and Desk.issued[l.installedIn] = first
}
// The room is assigned to the guest, and the guest receives a card with the next key of the room.
pred checkIn [g: Guest, r: Room] {
  assign[g, r]
  some c: Card - (Guest - g).card | let k = keyAfter[Desk.issued[r]] {
    no other: Card - c | other.room = r and other.key = k
    issued' = issued - Desk -> r -> Key + Desk -> r -> k
    card' = card ++ g -> c and room' = room ++ c -> r and key' = key ++ c -> k
  }
}
pred sameCards { card' = card and room' = room and key' = key and issued' = issued }
pred sameLocks { currentKey' = currentKey }
pred otherSteps { sameCards and sameLocks and (nothing or some g: Guest, r: Room | leave[g, r]) }

// The locks are connected to the desk. A guest can open the door from check-in until check-out.
pred LocksWithConnection {
  initialState
  always (otherSteps
    or (some l: Lock | checkOut[l.installedIn] and sameCards and currentKey' = currentKey - l -> Key)
    or some g: Guest, l: Lock |
      (checkIn[g, l.installedIn] and currentKey' = currentKey ++ l -> Desk.issued'[l.installedIn])
      or (enter[g, l.installedIn] and g.card.room = l.installedIn and some g.card.key & l.currentKey
        and sameCards and sameLocks))
}

// The locks are not connected to the desk. A guest can open the door with the current key of the lock
// and with the next key, which then becomes the current key. The old card still works after check-out.
pred enterWithCard [g: Guest, l: Lock] {
  enter[g, l.installedIn] and sameCards
  g.card.room = l.installedIn
  some k: g.card.key & (l.currentKey + keyAfter[l.currentKey]) | currentKey' = currentKey ++ l -> k
}
pred LocksWithoutConnection {
  initialState
  always (otherSteps
    or (some r: Room | checkOut[r] and sameCards and sameLocks)
    or some g: Guest | (some r: Room | checkIn[g, r] and sameLocks) or (some l: Lock | enterWithCard[g, l]))
}

// A guest checks in, enters the room, leaves it and checks out.
run Stay {
  LocksWithConnection
  some g: Guest, r: Room | (checkIn[g, r]; enter[g, r]; leave[g, r]; checkOut[r]; always nothing)
} for 2 but 1 Room, 3 Key

// There are guests in two rooms at the same time.
run TwoRoomsInUse {
  LocksWithConnection and eventually (some disj r, s: Room | some r.inside and some s.inside)
} for 2 but 3 Key

// The same questions in regular Alloy, for traces of at most 10 states.
run Enter { LocksWithoutConnection and eventually some inside } for 2 but 1 Room, 3 Key
check WithConnectionImpliesRoomOccupancy { LocksWithConnection implies RoomOccupancy } for 2 but 1 Room, 3 Key
check WithoutConnectionImpliesRoomOccupancy { LocksWithoutConnection implies RoomOccupancy } for 2 but 1 Room, 3 Key
