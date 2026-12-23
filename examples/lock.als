// A lock that one client at a time can have. docs/checks.md explains the checks of this model.

sig Client {}
var lone sig holder in Client {}
var sig waiting in Client {}
var lone sig crashed in Client {}

// What users of the lock may see: it goes from free to a client, or from a client to free.
pred Lock { no holder and always (no holder or no holder' or holder' = holder) }

// The same lock, which is also free again and again.
pred LockThatGetsFree { Lock and always eventually no holder }

// How the lock works: clients wait, and one of them gets the lock when it is free.
pred start { no holder and no waiting and no crashed }
pred request [c: Client] {
  c not in waiting + holder
  waiting' = waiting + c and holder' = holder and crashed' = crashed
}
pred grant [c: Client] {
  c in waiting and no holder
  holder' = c and waiting' = waiting - c and crashed' = crashed
}
pred release [c: Client] {
  c in holder - crashed
  no holder' and waiting' = waiting and crashed' = crashed
}
pred stay { holder' = holder and waiting' = waiting and crashed' = crashed }
pred step { stay or some c: Client | request[c] or grant[c] or release[c] }

pred Queue { start and always step }

// A mistake: the lock goes to a waiting client without a look at the holder.
pred grantTooEarly [c: Client] {
  c in waiting
  holder' = c and waiting' = waiting - c and crashed' = crashed
}
pred CarelessQueue { start and always (step or some c: Client | grantTooEarly[c]) }

// The client that has the lock can crash, and then does nothing any more.
pred crash { some holder - crashed and crashed' = holder and holder' = holder and waiting' = waiting }
pred CrashingQueue { start and always (step or crash) }

// What must stay possible.
pred isFree { no holder }

// Fairness: a client does not keep the lock forever.
pred releasesInTheEnd {
  (eventually always some holder) implies always eventually some c: Client | release[c]
}
pred FairQueue { Queue and releasesInTheEnd }

run Queue for 2
