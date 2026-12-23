// A room is assigned to a guest. docs/details.md explains the checks of this model.

sig Room {}
one sig Guest {
  var assignedRoom: lone Room,  // the room that is assigned at arrival
  var reservedRoom: lone Room   // the room that is reserved at booking
}

// The specification: a room is reserved at booking, and the guest gets that room at arrival.
pred RoomSelectedAtBooking {
  no assignedRoom and one reservedRoom
  always (reservedRoom' = reservedRoom
    and (assignedRoom' = assignedRoom or (no assignedRoom and assignedRoom' = reservedRoom)))
}

// A design without a reserved room: the room is selected at arrival.
pred RoomSelectedAtArrival {
  no assignedRoom and always (assignedRoom' = assignedRoom or no assignedRoom)
}

// A design in which the guest can get another room later.
pred RoomCanChange { no assignedRoom and always (assignedRoom' = assignedRoom or some assignedRoom') }

run RoomSelectedAtBooking for 2

// The same questions in regular Alloy, for traces of at most 10 states.
check BookingRefinesArrival { RoomSelectedAtBooking implies RoomSelectedAtArrival } for exactly 2 Room
// This has a counterexample, because reservedRoom is not hidden.
check ArrivalRefinesBooking { RoomSelectedAtArrival implies RoomSelectedAtBooking } for exactly 2 Room
// Here a quantified room replaces reservedRoom, which is possible because reservedRoom never changes.
pred RoomSelectedAtBookingWithoutVariable {
  no assignedRoom
  some r: Room | always (assignedRoom' = assignedRoom or (no assignedRoom and Guest.assignedRoom' = r))
}
check ArrivalRefinesBookingWithoutVariable {
  RoomSelectedAtArrival implies RoomSelectedAtBookingWithoutVariable
} for exactly 2 Room
