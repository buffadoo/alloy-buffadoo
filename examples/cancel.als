// A reservation is cancelled. docs/checks.md explains this model.
// Without the word value, the check has a counterexample.

sig Guest, Room {}
value sig Reservation { guest: one Guest, room: one Room }

// After you cancel one reservation, there is no other one for the same guest and room.
check NothingIsLeft {
  all booked: set Reservation, cancelled: booked |
    no other: booked - cancelled | other.guest = cancelled.guest and other.room = cancelled.room
} for 2
