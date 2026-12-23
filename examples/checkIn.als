// The use of a hotel room, coarse and in detail. docs/checks.md explains this model.

sig Guest {}
var lone sig guestInRoom in Guest {}
var lone sig guestAtDesk in Guest {}
var lone sig guestWhoPaid in Guest {}

// Coarse: in each step, a guest enters the empty room or leaves it.
pred RoomUse {
  no guestInRoom
  always ((no guestInRoom and some guestInRoom') or (some guestInRoom and no guestInRoom'))
}

// Detailed: a guest comes to the desk, pays, enters the room and leaves it.
pred comeToDesk {
  no guestAtDesk and some guestAtDesk'
  no guestWhoPaid' and guestInRoom' = guestInRoom
}
pred pay {
  some guestAtDesk and no guestWhoPaid and guestWhoPaid' = guestAtDesk
  guestAtDesk' = guestAtDesk and guestInRoom' = guestInRoom
}
pred enterRoom {
  some guestWhoPaid and guestInRoom' = guestWhoPaid
  no guestAtDesk' and no guestWhoPaid'
}
pred leaveRoom {
  some guestInRoom and no guestInRoom'
  guestAtDesk' = guestAtDesk and guestWhoPaid' = guestWhoPaid
}
pred nobodyPresent { no guestInRoom and no guestAtDesk and no guestWhoPaid }

pred CheckIn {
  nobodyPresent
  always ((no guestInRoom and comeToDesk) or pay or enterRoom or leaveRoom)
}

// A mistake: a guest can come to the desk, pay and enter while another guest is in the room.
pred CheckInWhileOccupied {
  nobodyPresent
  always (comeToDesk or pay or enterRoom or leaveRoom)
}

run CheckIn for 2
// Regular Alloy compares each state, so this has a counterexample at the desk.
check CheckInImpliesRoomUse { CheckIn implies RoomUse } for 2

// With a step in which the guest in the room stays the same, the implication has no counterexample.
pred RoomUseWithUnchangedRoom {
  no guestInRoom
  always (guestInRoom' = guestInRoom or no guestInRoom or no guestInRoom')
}
check CheckInImpliesRoomUseWithUnchangedRoom { CheckIn implies RoomUseWithUnchangedRoom } for 2
