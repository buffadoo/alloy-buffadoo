// A lock that at most one process has. docs/checks.md explains the checks of this model.

sig Process {}
var lone sig processWithLock in Process {}
var sig processesWithRequest in Process {}
var lone sig stoppedProcess in Process {}

// The specification: between two processes with the lock there is a state in which no process has it.
pred LockSpecification {
  no processWithLock
  always (no processWithLock or no processWithLock' or processWithLock' = processWithLock)
}

// The specification with liveness: there is always a later state in which no process has the lock.
pred LiveLockSpecification { LockSpecification and always eventually no processWithLock }

// The design: a process gets the lock after a request, when no process has it.
pred start { no processWithLock and no processesWithRequest and no stoppedProcess }
pred requestLock [p: Process] {
  p not in processesWithRequest + processWithLock
  processesWithRequest' = processesWithRequest + p
  processWithLock' = processWithLock and stoppedProcess' = stoppedProcess
}
pred assignLock [p: Process] {
  p in processesWithRequest and no processWithLock
  processWithLock' = p and processesWithRequest' = processesWithRequest - p
  stoppedProcess' = stoppedProcess
}
pred releaseLock [p: Process] {
  p in processWithLock - stoppedProcess
  no processWithLock'
  processesWithRequest' = processesWithRequest and stoppedProcess' = stoppedProcess
}
pred noChange {
  processWithLock' = processWithLock
  processesWithRequest' = processesWithRequest and stoppedProcess' = stoppedProcess
}
pred step { noChange or some p: Process | requestLock[p] or assignLock[p] or releaseLock[p] }

pred LockDesign { start and always step }

// A design with a mistake: the lock is assigned without the condition that no process has it.
pred assignLockWithoutCondition [p: Process] {
  p in processesWithRequest
  processWithLock' = p and processesWithRequest' = processesWithRequest - p
  stoppedProcess' = stoppedProcess
}
pred LockDesignWithMistake {
  start and always (step or some p: Process | assignLockWithoutCondition[p])
}

// The process with the lock can stop, and has no steps after that.
pred stopProcess {
  some processWithLock - stoppedProcess
  stoppedProcess' = processWithLock
  processWithLock' = processWithLock and processesWithRequest' = processesWithRequest
}
pred LockDesignWithStop { start and always (step or stopProcess) }

// The predicate for the check of reachability.
pred lockIsFree { no processWithLock }

// Fairness: a lock that a process has is released later.
pred lockIsReleased {
  (eventually always some processWithLock) implies always eventually some p: Process | releaseLock[p]
}
pred FairLockDesign { LockDesign and lockIsReleased }

run LockDesign for 2
