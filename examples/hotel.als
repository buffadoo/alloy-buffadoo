// A guest reserves a room and gets it at arrival. docs/details.md explains the checks of this model.

sig Room {}
one sig Guest {
  var reservedRoom: lone Room,  // the room that the guest reserves at booking
  var assignedRoom: lone Room   // the room that the guest gets at arrival
}

pred checkIn [r: Room] {
  no assignedRoom
  assignedRoom' = Guest -> r
}
pred sameAssignedRoom { assignedRoom' = assignedRoom }

// The coarse model: the guest reserves a room at booking, and gets that room at arrival.
pred reserveRoom [r: Room] {
  no reservedRoom and reservedRoom' = Guest -> r
  sameAssignedRoom
}
pred checkInToReservedRoom [r: Room] {
  r = Guest.reservedRoom and checkIn[r]
  reservedRoom' = reservedRoom
}
pred nothing { sameAssignedRoom and reservedRoom' = reservedRoom }
pred RoomSelectedAtBooking {
  no reservedRoom and no assignedRoom
  always (nothing or some r: Room | reserveRoom[r] or checkInToReservedRoom[r])
}

// The detailed model: the hotel chooses the room when the guest arrives.
pred RoomSelectedAtArrival {
  no assignedRoom
  always (sameAssignedRoom or some r: Room | checkIn[r])
}

// Another detailed model: the guest can get another room later.
pred changeRoom [r: Room] {
  some assignedRoom - Guest -> r
  assignedRoom' = Guest -> r
}
pred RoomCanChange {
  no assignedRoom
  always (sameAssignedRoom or some r: Room | checkIn[r] or changeRoom[r])
}

run GuestGetsReservedRoom { RoomSelectedAtBooking and eventually some assignedRoom } for exactly 2 Room

// The same questions in regular Alloy, for traces of at most 10 states.
check BookingRefinesArrival { RoomSelectedAtBooking implies RoomSelectedAtArrival } for exactly 2 Room
// This has a counterexample, because reservedRoom is not hidden: the guest gets a room without a reservation.
check ArrivalRefinesBooking {
  RoomSelectedAtArrival and always no reservedRoom implies RoomSelectedAtBooking
} for exactly 2 Room
// Here a quantified room replaces reservedRoom, which is possible because the guest reserves at most one room.
pred RoomSelectedAtBookingWithoutVariable {
  no assignedRoom
  some r: Room | always (sameAssignedRoom or checkIn[r])
}
check ArrivalRefinesBookingWithoutVariable {
  RoomSelectedAtArrival implies RoomSelectedAtBookingWithoutVariable
} for exactly 2 Room
