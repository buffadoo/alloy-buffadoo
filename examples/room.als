// A hotel room is free, occupied or broken, and is never repaired. docs/checks.md explains this model.

abstract sig RoomState {}
one sig Free, Occupied, Broken extends RoomState {}
one sig Room { var state: one RoomState }

pred arrive { Room.state = Free and Room.state' = Occupied }
pred leave { Room.state = Occupied and Room.state' = Free }
pred break { Room.state = Occupied and Room.state' = Broken }
pred noChange { state' = state }
fact { Room.state = Free and always (arrive or leave or break or noChange) }

pred RoomIsFree { Room.state = Free }
pred BrokenRoomIsRepaired { always (Room.state = Broken implies eventually Room.state = Free) }

// Two ways to assume that a guest does not stay forever.
pred RoomIsAlwaysFreeLater { always eventually Room.state = Free }
pred LeavingIsFair { (eventually always Room.state = Occupied) implies always eventually leave }

// The condition under which the room can still become free, written by hand.
check CanBecomeFree { always Room.state in Free + Occupied }

check FreeLater { RoomIsAlwaysFreeLater }
check RepairedWithFirstAssumption { RoomIsAlwaysFreeLater implies BrokenRoomIsRepaired }
check RepairedWithSecondAssumption { LeavingIsFair implies BrokenRoomIsRepaired }
