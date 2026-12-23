// A lock that at most one process has. docs/details.md explains the checks of this model.

sig Process {}
var lone sig processWithLock in Process {}
var lone sig firstRequest in Process {}   // the process that gets the lock next
var lone sig secondRequest in Process {}
var lone sig stoppedProcess in Process {}

// The specification: between two processes with the lock there is a state in which no process has it.
pred Lock {
  no processWithLock
  always (no processWithLock or no processWithLock' or processWithLock' = processWithLock)
}

// Liveness: in every state, there is a later state in which no process has the lock.
pred liveness { always eventually no processWithLock }
pred LockWithLiveness { Lock and liveness }

// The design: a queue with places for two requests.
pred initialState { no processWithLock and no firstRequest and no secondRequest and no stoppedProcess }
pred requestLock [p: Process] {
  p not in processWithLock + firstRequest + secondRequest
  no firstRequest implies (firstRequest' = p and no secondRequest')
    else (no secondRequest and firstRequest' = firstRequest and secondRequest' = p)
  processWithLock' = processWithLock and stoppedProcess' = stoppedProcess
}
pred firstRequestGetsLock {
  some firstRequest and processWithLock' = firstRequest
  firstRequest' = secondRequest and no secondRequest'
  stoppedProcess' = stoppedProcess
}
pred assignLock { no processWithLock and firstRequestGetsLock }
pred releaseLock {
  some processWithLock - stoppedProcess and no processWithLock'
  sameRequests and stoppedProcess' = stoppedProcess
}
pred sameRequests { firstRequest' = firstRequest and secondRequest' = secondRequest }
pred noChange { processWithLock' = processWithLock and sameRequests and stoppedProcess' = stoppedProcess }
pred step { noChange or assignLock or releaseLock or some p: Process | requestLock[p] }

pred Queue { initialState and always step }

// With preemption, the first request gets the lock while another process has it.
pred preemptLock { some processWithLock and firstRequestGetsLock }
pred QueueWithPreemption { initialState and always (step or preemptLock) }

// The process with the lock can stop, and has no steps after that.
pred stopProcess {
  some processWithLock - stoppedProcess and stoppedProcess' = processWithLock
  processWithLock' = processWithLock and sameRequests
}
pred QueueWithStoppedProcess { initialState and always (step or stopProcess) }

// The predicate for the check of reachability.
pred lockIsFree { no processWithLock }

// Weak fairness of releaseLock: when the step is always possible from some state on, it is taken again and again.
pred weakFairness {
  (eventually always some processWithLock - stoppedProcess) implies always eventually releaseLock
}
pred FairQueue { Queue and weakFairness }

run Queue for 2
check FirstRequestGetsLockFirst { Queue implies always processWithLock' in processWithLock + firstRequest } for 3

// The same questions in regular Alloy, for traces of at most 10 states.
check QueueRefinesLock { Queue implies Lock } for 2
check QueueWithPreemptionRefinesLock { QueueWithPreemption implies Lock } for 2
check QueueRefinesLockWithLiveness { Queue implies LockWithLiveness } for 2
check FairQueueRefinesLockWithLiveness { FairQueue implies LockWithLiveness } for 2
// The condition of releaseLock is written by hand: when it is true, the next state can have a free lock.
pred releaseLockIsPossible { some processWithLock - stoppedProcess }
check LockCanBecomeFree { Queue implies always (lockIsFree or releaseLockIsPossible) } for 2
check LockCanBecomeFreeWithStoppedProcess {
  QueueWithStoppedProcess implies always (lockIsFree or releaseLockIsPossible)
} for 2
// A fairness predicate must not exclude the step stopProcess.
run StopWithWeakFairness { QueueWithStoppedProcess and weakFairness and eventually stopProcess } for 2
run StopWithLiveness { QueueWithStoppedProcess and liveness and eventually stopProcess } for 2
