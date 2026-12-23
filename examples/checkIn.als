// The use of a hotel room, coarse and in detail. docs/checks.md explains this model.

sig Guest {}
var lone sig guestInRoom in Guest {}
var lone sig guestAtDesk in Guest {}
var lone sig guestWhoPaid in Guest {}

// Coarse: a guest enters an empty room, or leaves the room.
pred RoomUse {
  no guestInRoom
  always (guestInRoom' = guestInRoom or no guestInRoom or no guestInRoom')
}

// Detailed: a guest comes to the desk, pays, enters the room and leaves it.
pred comeToDesk {
  no guestAtDesk and one guestAtDesk' and guestAtDesk' != guestInRoom
  guestWhoPaid' = guestWhoPaid and guestInRoom' = guestInRoom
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
pred noChange { guestInRoom' = guestInRoom and guestAtDesk' = guestAtDesk and guestWhoPaid' = guestWhoPaid }
pred nobodyPresent { no guestInRoom and no guestAtDesk and no guestWhoPaid }

pred CheckIn {
  nobodyPresent
  always (comeToDesk or pay or (no guestInRoom and enterRoom) or leaveRoom or noChange)
}

// The guest can also enter the room when another guest is in it.
pred CheckInToOccupiedRoom {
  nobodyPresent
  always (comeToDesk or pay or enterRoom or leaveRoom or noChange)
}

run OneStay { CheckIn and comeToDesk and after (pay and after (enterRoom and after leaveRoom)) } for 2

// Regular Alloy:
check CheckInRefinesRoomUse { CheckIn implies RoomUse } for 2
check CheckInToOccupiedRoomRefinesRoomUse { CheckInToOccupiedRoom implies RoomUse } for 2
