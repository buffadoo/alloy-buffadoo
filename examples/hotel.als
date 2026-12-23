// A guest gets a room. docs/checks.md explains the checks of this model.

sig Room {}
var lone sig told in Room {}      // the room that the guest hears
var lone sig reserved in Room {}  // the room that the hotel keeps for the guest

// The hotel takes a room when the guest arrives.
pred chosenAtArrival { no told and always (told' = told or no told) }

// The hotel takes a room when the guest books, and tells it at arrival.
pred chosenAtBooking {
  no told and one reserved
  always (reserved' = reserved and (told' = told or (no told and told' = reserved)))
}

run chosenAtBooking for 2
