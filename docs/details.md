# Rules of the checks and value sigs

[checks.md](checks.md) has an example of each feature. This page has the rules.

## All three checks

- The predicates that you choose have no parameters.
- The facts of the model always apply.
- The answer is for the scope that you give, such as `exactly 2 Guest`. An exact scope is faster.
- The checks use the tools of [mCRL2](https://www.mcrl2.org/).

## Check Refinement

You choose what is compared:

| Choice | Meaning |
|---|---|
| Only the steps that change a visible variable, as in TLA+ | The detailed trace can have more steps, when they change only hidden variables. |
| Each state | Both traces have the same visible values in each state. |

- Hide each variable that only one of the two predicates uses.
- When the visible variables can stay the same forever in the detailed model, the coarse model must allow this too.
- Both predicates can have liveness and fairness.

In [lock.als](../examples/lock.als), processes request a lock. The hidden variables are `Queue.firstRequest`, `Queue.secondRequest` and `stoppedProcess`:

| Detailed | Coarse | Refines | Reason |
|---|---|---|---|
| `QueueUse` | `LockUse` | Yes | Only one process at a time gets the lock, and it is released before the next one gets it. |
| `QueueWithPreemption` | `LockUse` | No | The lock goes directly from one process to another. |
| `QueueUse` | `LockWithLiveness` | No | A process can keep the lock forever. |
| `FairQueue` | `LockWithLiveness` | Yes | `releaseLock` has weak fairness. |

In [roomKeys.als](../examples/roomKeys.als), the coarse model is `RoomOccupancy`, and the detailed models are `LocksWithoutConnection` and `LocksWithConnection`. The hidden variables are `Guest.card`, `Card.room`, `Card.key`, `Lock.currentKey` and `Desk.issued`, and the scope is `2 but 1 Room, 3 Key`. In regular Alloy, `check { LocksWithoutConnection implies RoomOccupancy }` gives the same counterexample.

In [hotel.als](../examples/hotel.als), the hidden variable belongs to the coarse model. `RoomSelectedAtArrival` refines `RoomSelectedAtBooking` for `exactly 2 Room` when `Guest.reservedRoom` is hidden.

## Check Reachability

- The predicate to reach is about one state, so it cannot have `'` or `after`.
- The traces that you examine cannot have liveness or fairness.

## Check Machine Closure

- The traces that you examine cannot have liveness or fairness. The assumption can.
- Weak fairness of a step is machine-closed when its condition is true only in states in which the step is possible. You write this condition yourself.
- For an assumption `always eventually P`, the answer is the same as that of *Check Reachability* for `P`.

## Value sigs

**Declaration**

- The fields can have sets, relations and other value sigs, but not a sig that changes.
- A value sig cannot be `var`, `one` or `abstract`, cannot extend another sig, and cannot have a fact of its own.
- You give one argument for each field, in their order: `Reservation[g, r, n]` in [reservations.als](../examples/reservations.als).

**Scope**

- Without a scope of its own, a value sig gets an atom for each value, for at most 64 values. With more values, it gets the default scope of the command. When the command has none, you must give a scope.
- With fewer atoms than values, you get a warning. A comparison with a missing value is false, and its negation with `not` is true. The answer of the command can then be different from the answer with all values.
- With many values, an exact scope for the sigs in the fields is much faster.

**Facts**

- A fact that forbids some values leaves no instances when the scope has room for all values. To exclude the empty set, write `some Guest` as the type of the field.

## When there is no answer

| Message | What to do |
|---|---|
| `The traces have liveness or fairness, which is not covered.` | Examine the traces without fairness, such as `QueueUse` and not `FairQueue`. |
| `The predicate to reach has ' or after, which is not covered.` | Write a predicate about one state. |
| `… because … has no trace in this scope.` | Nothing was compared. Do a `run` of the detailed predicate first. |
