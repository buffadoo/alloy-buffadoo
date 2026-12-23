// Guests book rooms of a hotel. docs/details.md explains the value sig of this model.

sig Guest, Room, Night {}
value sig Reservation { guest: one Guest, room: one Room, night: one Night }

var sig booked in Reservation {}

pred initialState { no booked }
pred roomIsFree [r: Room, n: Night] { no b: booked | b.room = r and b.night = n }
pred book [g: Guest, r: Room, n: Night] {
  roomIsFree[r, n]
  booked' = booked + Reservation[g, r, n]
}
pred cancel [g: Guest, r: Room, n: Night] {
  Reservation[g, r, n] in booked
  booked' = booked - Reservation[g, r, n]
}
pred noChange { booked' = booked }
fact {
  initialState
  always (noChange or some g: Guest, r: Room, n: Night | book[g, r, n] or cancel[g, r, n])
}

pred hotelIsFull { all r: Room, n: Night | not roomIsFree[r, n] }

run HotelIsFull { eventually hotelIsFull } for exactly 2 Guest, exactly 2 Room, exactly 2 Night
check RoomHasOneGuestPerNight {
  always all r: Room, n: Night | lone b: booked | b.room = r and b.night = n
} for exactly 2 Guest, exactly 2 Room, exactly 2 Night
check GuestHasOneRoomPerNight {
  always all g: Guest, n: Night | lone b: booked | b.guest = g and b.night = n
} for exactly 2 Guest, exactly 2 Room, exactly 2 Night
// With one reservation in the scope, this check misses the counterexample, and Alloy gives a warning.
check GuestHasOneRoomInSmallScope {
  always all g: Guest, n: Night | lone b: booked | b.guest = g and b.night = n
} for exactly 2 Guest, exactly 2 Room, exactly 2 Night, 1 Reservation
