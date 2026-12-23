// A hotel room is free, occupied or broken, and is never repaired. docs/checks.md explains this model.

abstract sig RoomState {}
one sig Free, Occupied, Broken extends RoomState {}
var one sig room in RoomState {}

pred arrive { room = Free and room' = Occupied }
pred leave { room = Occupied and room' = Free }
pred break { room = Occupied and room' = Broken }
pred noChange { room' = room }
fact { room = Free and always (arrive or leave or break or noChange) }

pred RoomIsFree { room = Free }
pred BrokenRoomIsRepaired { always (room = Broken implies eventually room = Free) }

// Two ways to assume that a guest does not stay forever.
pred RoomIsAlwaysFreeLater { always eventually room = Free }
pred LeavingIsFair { (eventually always room = Occupied) implies always eventually leave }

// The condition under which the room can still become free, written by hand.
check CanBecomeFree { always room in Free + Occupied }

check FreeLater { RoomIsAlwaysFreeLater }
check RepairedWithFirstAssumption { RoomIsAlwaysFreeLater implies BrokenRoomIsRepaired }
check RepairedWithSecondAssumption { LeavingIsFair implies BrokenRoomIsRepaired }
