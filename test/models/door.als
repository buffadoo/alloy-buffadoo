one sig Door {}
var lone sig OpenDoor in Door {}

pred openDoor { no OpenDoor and OpenDoor' = Door }
pred closeDoor { some OpenDoor and no OpenDoor' }
pred noChange { OpenDoor' = OpenDoor }

pred doorCanOpen { enabled openDoor }
pred doorOpensWhenPossible { (eventually always enabled openDoor) implies always eventually openDoor }
pred doorOpensAndCloses { no OpenDoor and always (openDoor or closeDoor or noChange) }
pred doorOnlyOpens { no OpenDoor and always (openDoor or noChange) }

pred someStepIsPossible { always enabled (openDoor or closeDoor) }
