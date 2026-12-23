// A hotel room is free, occupied or broken. docs/checks.md explains this model.

abstract sig RoomState {}
one sig Free, Occupied, Broken extends RoomState {}
var one sig room in RoomState {}

fact {
  room = Free
  always (room' = room
    or (room = Free and room' = Occupied)
    or (room = Occupied and room' = Free)
    or (room = Occupied and room' = Broken))
}

pred RoomIsFree { room = Free }
pred GuestsAlwaysLeave { always eventually room = Free }

// Regular Alloy:
check RoomIsAlwaysFreeLater { always eventually RoomIsFree }
check RoomNeverBreaks { GuestsAlwaysLeave implies always room != Broken }
