// A hotel room that guests can damage. docs/checks.md explains this model.

abstract sig RoomState {}
one sig Free, Occupied, Damaged extends RoomState {}
one sig Room { var state: one RoomState }

// A guest checks in and checks out. A guest can also damage the room, and the staff repairs it.
pred checkIn { Room.state = Free and Room.state' = Occupied }
pred checkOut { Room.state = Occupied and Room.state' = Free }
pred damageRoom { Room.state = Occupied and Room.state' = Damaged }
pred repairRoom { Room.state = Damaged and Room.state' = Free }
pred nothing { state' = state }

pred HotelWithRepair { RoomIsFree and always (checkIn or checkOut or damageRoom or repairRoom or nothing) }
pred HotelWithoutRepair { RoomIsFree and always (checkIn or checkOut or damageRoom or nothing) }

// The predicate for the check of reachability.
pred RoomIsFree { Room.state = Free }

// Two assumptions for the check of machine closure.
pred NoGuestStaysForever { always (Room.state = Occupied implies eventually Room.state != Occupied) }
pred RoomIsAlwaysFreeAgain { always eventually RoomIsFree }

// A guest checks in and damages the room, and the staff repairs it.
run RoomIsRepaired { HotelWithRepair and (checkIn; damageRoom; repairRoom; always nothing) }

// The same questions in regular Alloy, for traces of at most 10 states.
// Both have a counterexample in which a guest never checks out.
check FreeAgainWithRepair { HotelWithRepair implies RoomIsAlwaysFreeAgain }
check FreeAgainWithoutRepair { HotelWithoutRepair implies RoomIsAlwaysFreeAgain }
// A damaged room is never repaired, but with the second assumption there is no counterexample.
pred DamagedRoomIsRepaired { always (Room.state = Damaged implies eventually RoomIsFree) }
check RepairedWithFirstAssumption { HotelWithoutRepair and NoGuestStaysForever implies DamagedRoomIsRepaired }
check RepairedWithSecondAssumption { HotelWithoutRepair and RoomIsAlwaysFreeAgain implies DamagedRoomIsRepaired }
