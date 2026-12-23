// Processes take and release a lock, one process at a time. docs/details.md explains the checks of this model.

sig Process {}
one sig Lock { var process: lone Process }  // the process that took the lock, until it releases it
one sig Queue {
  var firstRequest: lone Process,  // the process that gets the lock next
  var secondRequest: lone Process
}
var lone sig stoppedProcess in Process {}

// The coarse model: a process takes the lock and releases it before another process takes it.
pred LockUse {
  no Lock.process
  always (no Lock.process or no Lock.process' or Lock.process' = Lock.process)
}

// Liveness: in every state, there is a later state in which the lock is free.
pred liveness { always eventually no Lock.process }
pred LockWithLiveness { LockUse and liveness }

// The detailed model: processes request the lock, and wait in a queue with two places.
pred initialState { no Lock.process and no Queue.firstRequest and no Queue.secondRequest and no stoppedProcess }
pred requestLock [p: Process] {
  p not in Lock.process + Queue.firstRequest + Queue.secondRequest
  no Queue.firstRequest implies (Queue.firstRequest' = p and no Queue.secondRequest')
    else (no Queue.secondRequest and Queue.firstRequest' = Queue.firstRequest and Queue.secondRequest' = p)
  Lock.process' = Lock.process and stoppedProcess' = stoppedProcess
}
pred firstRequestGetsLock {
  some Queue.firstRequest and Lock.process' = Queue.firstRequest
  Queue.firstRequest' = Queue.secondRequest and no Queue.secondRequest'
  stoppedProcess' = stoppedProcess
}
pred assignLock { no Lock.process and firstRequestGetsLock }
pred releaseLock {
  some Lock.process - stoppedProcess and no Lock.process'
  sameRequests and stoppedProcess' = stoppedProcess
}
pred sameRequests { Queue.firstRequest' = Queue.firstRequest and Queue.secondRequest' = Queue.secondRequest }
pred noChange { Lock.process' = Lock.process and sameRequests and stoppedProcess' = stoppedProcess }
pred step { noChange or assignLock or releaseLock or some p: Process | requestLock[p] }

pred QueueUse { initialState and always step }

// With preemption, the first process in the queue takes the lock before the other process releases it.
pred preemptLock { some Lock.process and firstRequestGetsLock }
pred QueueWithPreemption { initialState and always (step or preemptLock) }

// A process can stop before it releases the lock, and then never releases it.
pred stopProcess {
  some Lock.process - stoppedProcess and stoppedProcess' = Lock.process
  Lock.process' = Lock.process and sameRequests
}
pred QueueWithStoppedProcess { initialState and always (step or stopProcess) }

// The predicate for the check of reachability.
pred lockIsFree { no Lock.process }

// Weak fairness of releaseLock: when the step is always possible from some state on, it is taken again and again.
pred weakFairness {
  (eventually always some Lock.process - stoppedProcess) implies always eventually releaseLock
}
pred FairQueue { QueueUse and weakFairness }

// Each process gets the lock, and at the end the lock is free.
run EachProcessGetsLock {
  QueueUse and (all p: Process | eventually Lock.process = p) and eventually always no Lock.process
} for exactly 2 Process
check FirstRequestGetsLockFirst { QueueUse implies always Lock.process' in Lock.process + Queue.firstRequest } for 3

// The same questions in regular Alloy, for traces of at most 10 states.
check QueueRefinesLock { QueueUse implies LockUse } for 2
check QueueWithPreemptionRefinesLock { QueueWithPreemption implies LockUse } for 2
check QueueRefinesLockWithLiveness { QueueUse implies LockWithLiveness } for 2
check FairQueueRefinesLockWithLiveness { FairQueue implies LockWithLiveness } for 2
// The condition of releaseLock is written by hand: when it is true, the next state can have a free lock.
pred releaseLockIsPossible { some Lock.process - stoppedProcess }
check LockCanBecomeFree { QueueUse implies always (lockIsFree or releaseLockIsPossible) } for 2
check LockCanBecomeFreeWithStoppedProcess {
  QueueWithStoppedProcess implies always (lockIsFree or releaseLockIsPossible)
} for 2
// A fairness predicate must not exclude the step stopProcess.
run StopWithWeakFairness { QueueWithStoppedProcess and weakFairness and eventually stopProcess } for 2
run StopWithLiveness { QueueWithStoppedProcess and liveness and eventually stopProcess } for 2
