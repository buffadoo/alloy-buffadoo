// A room is assigned to a guest. docs/checks.md explains the checks of this model.

sig Room {}
var lone sig roomOfGuest in Room {}   // the room of the guest after arrival
var lone sig reservedRoom in Room {}  // the room that is reserved for the guest

// The room is selected at arrival.
pred roomSelectedAtArrival {
  no roomOfGuest and always (roomOfGuest' = roomOfGuest or no roomOfGuest)
}

// The room is selected at booking, and is the room of the guest at arrival.
pred roomSelectedAtBooking {
  no roomOfGuest and one reservedRoom
  always (reservedRoom' = reservedRoom
    and (roomOfGuest' = roomOfGuest or (no roomOfGuest and roomOfGuest' = reservedRoom)))
}

run roomSelectedAtBooking for 2
