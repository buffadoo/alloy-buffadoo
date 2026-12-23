// A room is assigned to a guest. docs/checks.md explains the checks of this model.

sig Room {}
var lone sig assignedRoom in Room {}  // the room that is assigned at arrival
var lone sig reservedRoom in Room {}  // the room that is reserved at booking

// The room is selected at arrival.
pred RoomSelectedAtArrival {
  no assignedRoom and always (assignedRoom' = assignedRoom or no assignedRoom)
}

// The room is selected at booking, and that room is assigned at arrival.
pred RoomSelectedAtBooking {
  no assignedRoom and one reservedRoom
  always (reservedRoom' = reservedRoom
    and (assignedRoom' = assignedRoom or (no assignedRoom and assignedRoom' = reservedRoom)))
}

run RoomSelectedAtBooking for 2
