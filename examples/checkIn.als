// The use of a hotel room, coarse and in detail. docs/checks.md explains this model.

sig Guest {}
one sig Room { var guest: lone Guest }
one sig Desk { var guest: lone Guest, var guestWhoPaid: lone Guest }

// Coarse: in each step, a guest enters the empty room or leaves it.
pred RoomUse {
  no Room.guest
  always ((no Room.guest and some Room.guest') or (some Room.guest and no Room.guest'))
}

// Detailed: a guest comes to the desk, pays, enters the room and leaves it.
pred comeToDesk {
  no Desk.guest and some Desk.guest'
  Desk.guestWhoPaid' = Desk.guestWhoPaid and Room.guest' = Room.guest
}
pred pay {
  some Desk.guest and no Desk.guestWhoPaid and Desk.guestWhoPaid' = Desk.guest
  Desk.guest' = Desk.guest and Room.guest' = Room.guest
}
pred enterRoom {
  some Desk.guestWhoPaid and Room.guest' = Desk.guestWhoPaid
  no Desk.guest' and no Desk.guestWhoPaid'
}
pred leaveRoom {
  some Room.guest and no Room.guest'
  Desk.guest' = Desk.guest and Desk.guestWhoPaid' = Desk.guestWhoPaid
}
pred nobodyPresent { no Room.guest and no Desk.guest and no Desk.guestWhoPaid }

pred CheckIn {
  nobodyPresent
  always ((no Room.guest and comeToDesk) or pay or enterRoom or leaveRoom)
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
  no Room.guest
  always (Room.guest' = Room.guest or no Room.guest or no Room.guest')
}
check CheckInImpliesRoomUseWithUnchangedRoom { CheckIn implies RoomUseWithUnchangedRoom } for 2
