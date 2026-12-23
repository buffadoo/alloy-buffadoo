// The reservations of reservations.als without a value sig: a reservation is a tuple of a relation.

sig Guest, Room, Night {}
one sig Hotel { var booked: Guest -> Room -> Night }

pred initialState { no booked }
pred roomIsFree [r: Room, n: Night] { no g: Guest | g -> r -> n in Hotel.booked }
pred book [g: Guest, r: Room, n: Night] {
  roomIsFree[r, n]
  booked' = booked + Hotel -> g -> r -> n
}
pred cancel [g: Guest, r: Room, n: Night] {
  g -> r -> n in Hotel.booked
  booked' = booked - Hotel -> g -> r -> n
}
pred noChange { booked' = booked }
fact {
  initialState
  always (noChange or some g: Guest, r: Room, n: Night | book[g, r, n] or cancel[g, r, n])
}

run HotelIsFull { eventually all r: Room, n: Night | not roomIsFree[r, n] } for 2
check RoomHasOneGuestPerNight {
  always all r: Room, n: Night | lone g: Guest | g -> r -> n in Hotel.booked
} for 2
check GuestHasOneRoomPerNight {
  always all g: Guest, n: Night | lone r: Room | g -> r -> n in Hotel.booked
} for 2
