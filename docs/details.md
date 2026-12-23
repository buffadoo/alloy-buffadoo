# Details of refinement, reachability, machine closure and value sigs

This page has the rules and larger examples. Read [checks.md](checks.md) first: it explains each feature with one small model. The models are in the folder [examples](../examples), so that you can open them and do the same checks.

| Question | Feature |
|---|---|
| Is every trace of the design a trace of the specification? | [Check Refinement](#check-refinement) |
| Can a predicate still become true from every state? | [Check Reachability](#check-reachability) |
| Can every start of a trace go on to a trace that satisfies a fairness predicate? | [Check Machine Closure](#check-machine-closure) |
| How do I use a combination of values, or a set, as one atom? | [Value sigs](#value-sigs) |

## What you gain over regular Alloy

| Feature | Regular Alloy | With this extension |
|---|---|---|
| Check Refinement | A `check` examines traces of at most 10 states, or of the number that you give. You must replace a hidden variable by hand. | All traces of any length are examined. You select the variables to hide. |
| Check Reachability | There is no formula for "it can still become true". You can check a condition that you write by hand. | You select the predicate, and get the states after which it is impossible. |
| Check Machine Closure | A `run` for each step shows whether the fairness predicate excludes that step completely. | One check examines every start of every trace. |
| Value sigs | A relation is enough when each field has one atom. A field with a set needs facts and the right scope. | One word, `value`, gives all values, and a warning when the scope is too small. |

You do not need these features for each model. When the traces are short and no variable is hidden, a regular `check` gives the same answer, often faster. Each section below ends with the solution in regular Alloy, so that you can compare them. Java Alloy gives the same results for these solutions.

## How the three checks work

A `check` command looks for a counterexample in traces of at most 10 different states, unless you give another number of steps. The three checks on this page look at traces of any length, because they use the tools of [mCRL2](https://www.mcrl2.org/) to make all states of the model.

- They ask for predicates of the model without parameters. Such a predicate describes complete traces: the first state, and with `always` the steps.
- The facts of the model always apply.
- The answer is for the scope that you give. Write it as after `for` in a command, such as `exactly 2 Process`.
- An exact scope is faster. In the lock below, the refinement with fairness took about 12 seconds for `exactly 3 Process` and 24 seconds for `3`, which also includes 0, 1 and 2 processes.
- The words refinement, liveness, weak fairness and machine closure have the meaning that Leslie Lamport gives them for TLA+.

Start a check with the Command Palette, for example *Alloy: Check Refinement*, and choose the predicates in the lists that open. The answer is a card in the window with the results.

## Check Refinement

*Is every trace of the detailed predicate also a trace of the abstract predicate?*

Use it to compare a design with its specification. The specification has only the variables that matter to the users of the system. The design has more variables.

The model [lock.als](../examples/lock.als) has a lock that at most one process has. This is the specification:

```alloy
pred Lock {
  no processWithLock
  always (no processWithLock or no processWithLock' or processWithLock' = processWithLock)
}
```

Between two processes with the lock there is a state in which no process has it. The design is a queue with places for two requests:

```alloy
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
pred Queue { initialState and always step }
```

Here `step` is `requestLock` for a process, `assignLock`, `releaseLock` or `noChange`.

### A design that refines its specification

| Question | Answer |
|---|---|
| The detailed predicate | `Queue` |
| The predicate that it refines | `Lock` |
| The variables to hide | `firstRequest`, `secondRequest`, `stoppedProcess` |
| Scope | `exactly 2 Process` |

```text
Lock follows from Queue in this scope, for traces of any length.
```

The step `requestLock` does not change `processWithLock`. `Lock` must allow such a step, and it does with `processWithLock' = processWithLock`. A specification needs a step that changes nothing, because the two traces are compared state by state.

### A design that does not refine its specification

In `QueueWithPreemption`, the first request can also get the lock while another process has it. The check against `Lock` gives a counterexample:

```text
Lock does not follow from QueueWithPreemption. No trace of Lock starts with these states of a trace of QueueWithPreemption:
Static
  Process = {Process$0, Process$1}
State 0
  processWithLock = {}
State 1
  processWithLock = {}
State 2
  processWithLock = {}
State 3
  processWithLock = {Process$1}
State 4
  processWithLock = {Process$0}
```

In the step to state 4 the lock changes from one process to the other. The steps to the states 1 and 2 change only hidden variables.

### Which variables to hide

Hide a variable when its value does not matter for the comparison. Two traces are then equal when their other variables are equal in every state.

This is necessary when the abstract predicate restricts a variable that the detailed predicate does not have, or uses in another way. In [hotel.als](../examples/hotel.als) a room is assigned to a guest. The room is selected at arrival, or at booking:

```alloy
var lone sig assignedRoom in Room {}  // the room that is assigned at arrival
var lone sig reservedRoom in Room {}  // the room that is reserved at booking

pred RoomSelectedAtArrival {
  no assignedRoom and always (assignedRoom' = assignedRoom or no assignedRoom)
}
pred RoomSelectedAtBooking {
  no assignedRoom and one reservedRoom
  always (reservedRoom' = reservedRoom
    and (assignedRoom' = assignedRoom or (no assignedRoom and assignedRoom' = reservedRoom)))
}
```

| Detailed predicate | Refines | Hidden | Answer |
|---|---|---|---|
| `RoomSelectedAtArrival` | `RoomSelectedAtBooking` | `reservedRoom` | Yes |
| `RoomSelectedAtBooking` | `RoomSelectedAtArrival` | `reservedRoom` | Yes |
| `RoomSelectedAtArrival` | `RoomSelectedAtBooking` | nothing | No: `reservedRoom` can be empty in state 0 |

With `reservedRoom` hidden, each predicate refines the other, so the values of `assignedRoom` do not show when the room is selected. You do not have to say which value of `reservedRoom` belongs to which state.

A variable that the abstract predicate does not mention, such as `firstRequest` in `Lock`, may have any value. Hiding it does not change the answer, but the counterexample does not list it.

### Refinement with fairness and liveness

A specification can also have liveness, which says what must happen later:

```alloy
pred liveness { always eventually no processWithLock }
pred LockWithLiveness { Lock and liveness }
```

`Queue` does not refine `LockWithLiveness`, because it has traces in which a process always keeps the lock:

```text
LockWithLiveness does not follow from Queue. This trace of Queue is no trace of LockWithLiveness:
Static
  Process = {Process$0, Process$1}
State 0
  processWithLock = {}
State 1
  processWithLock = {}
State 2
  processWithLock = {Process$1}
The trace repeats from state 2 on.
```

The last line says that all later states are equal to state 2. The design needs fairness:

```alloy
pred weakFairness {
  (eventually always some processWithLock - stoppedProcess) implies always eventually releaseLock
}
pred FairQueue { Queue and weakFairness }
```

This is weak fairness of the step `releaseLock`. When the step is always possible from some state on, it is taken again and again. The step is possible when a process has the lock and is not stopped.

`FairQueue` refines `LockWithLiveness`.

### Refinement in regular Alloy

A refinement without hidden variables is an implication. These commands are at the end of [lock.als](../examples/lock.als):

```alloy
check QueueRefinesLock { Queue implies Lock } for 2
check QueueWithPreemptionRefinesLock { QueueWithPreemption implies Lock } for 2
check FairQueueRefinesLockWithLiveness { FairQueue implies LockWithLiveness } for 2
```

They give the same answers as the checks above. There are two differences.

**The length of the traces.** In [nights.als](../examples/nights.als) a season has 12 nights, and the predicate `LastNightIsNotReached` is false in the last one:

```alloy
pred NightsInOrder { tonight = first and always (tonight' = tonight or tonight' = tonight.next) }
pred LastNightIsNotReached { always tonight != last }
```

| Command | Result |
|---|---|
| `check { NightsInOrder implies LastNightIsNotReached } for exactly 12 Night` | No counterexample, because it needs 12 states |
| The same check with `for exactly 12 Night, 12 steps` | A counterexample |
| *Check Refinement* of `NightsInOrder` against `LastNightIsNotReached`, for `exactly 12 Night` | A counterexample, with 12 states |

In regular Alloy you must know how long the traces have to be. Alloy 6 can also examine traces of any length with `1.. steps`, but only with the separate program NuSMV or nuXmv.

**Hidden variables.** A `check` cannot hide a variable. This one gives a counterexample, although the guest gets the same rooms:

```alloy
check ArrivalRefinesBooking { RoomSelectedAtArrival implies RoomSelectedAtBooking } for exactly 2 Room
```

You can write the abstract predicate again without the variable. In [hotel.als](../examples/hotel.als), a quantified room replaces `reservedRoom`:

```alloy
pred RoomSelectedAtBookingWithoutVariable {
  no assignedRoom
  some r: Room | always (assignedRoom' = assignedRoom or (no assignedRoom and assignedRoom' = r))
}
check ArrivalRefinesBookingWithoutVariable {
  RoomSelectedAtArrival implies RoomSelectedAtBookingWithoutVariable
} for exactly 2 Room
```

Alloy finds no counterexample for this check. It is possible because `reservedRoom` never changes. When a hidden variable changes, you must write its value in each state as an expression of the other variables, and such an expression does not always exist.

## Check Reachability

*Can the predicate still become true from every state of every trace?*

Use it to find states after which something is impossible. The model has this predicate, which is about one state:

```alloy
pred lockIsFree { no processWithLock }
```

| Predicate to reach | Traces to examine | Answer |
|---|---|---|
| `lockIsFree` | `Queue` | Yes |
| `lockIsFree` | `QueueWithStoppedProcess` | No |

In `QueueWithStoppedProcess`, the process with the lock can stop. It has no steps after that, so the lock is not released:

```text
lockIsFree cannot be reached from the last of these states of a trace:
Static
  Process = {Process$0, Process$1}
State 0
  processWithLock = {}
  firstRequest = {}
  secondRequest = {}
  stoppedProcess = {}
State 1
  processWithLock = {}
  firstRequest = {Process$1}
  secondRequest = {}
  stoppedProcess = {}
State 2
  processWithLock = {Process$1}
  firstRequest = {}
  secondRequest = {}
  stoppedProcess = {}
State 3
  processWithLock = {Process$1}
  firstRequest = {}
  secondRequest = {}
  stoppedProcess = {Process$1}
```

`QueueWithStoppedProcess` still refines `Lock`, because the lock never changes directly from one process to another.

Reachability is also different from liveness:

| Formula or check | Meaning | For `Queue` |
|---|---|---|
| `always eventually lockIsFree` | After each state, every trace has a state in which it is true. | No, a process can always keep the lock. |
| *Check Reachability* of `lockIsFree` | After each state, there is a trace that has a state in which it is true. | Yes, `releaseLock` is possible in each state in which a process has the lock. |

A `run` command answers a third question: whether there is one trace in which it is true.

### Reachability in regular Alloy

A formula of Alloy is about one trace. "It can still become true" is about all ways in which a trace can go on, so no formula of Alloy says it. `always eventually lockIsFree` is a stronger requirement, and is false for `Queue`.

You can write by hand when a step is possible, and check that condition:

```alloy
pred releaseLockIsPossible { some processWithLock - stoppedProcess }
check LockCanBecomeFree { Queue implies always (lockIsFree or releaseLockIsPossible) } for 2
check LockCanBecomeFreeWithStoppedProcess {
  QueueWithStoppedProcess implies always (lockIsFree or releaseLockIsPossible)
} for 2
```

Alloy finds no counterexample for the first check, and finds one for the second. This works here because one step is enough to make the lock free. When it takes more steps, you need a condition for each of them. A mistake in such a condition gives a wrong answer.

## Check Machine Closure

*Can every start of a trace still go on to a trace that satisfies the fairness predicate?*

A fairness predicate says which steps must be taken again and again. It must not exclude a step that the design allows. When it does, checks of the design with this predicate leave out some of its states, and a mistake in those states is not found.

| Fairness predicate | Traces to examine | Answer |
|---|---|---|
| `weakFairness` | `Queue` | Machine-closed |
| `weakFairness` | `QueueWithStoppedProcess` | Machine-closed |
| `liveness` | `Queue` | Machine-closed |
| `liveness` | `QueueWithStoppedProcess` | Not machine-closed |

It is tempting to add `liveness` to the design as an assumption, because the design then has the liveness of the specification. For `QueueWithStoppedProcess` the check shows what is wrong with that:

```text
liveness is not machine-closed. A trace that starts with these states cannot satisfy it:
Static
  Process = {Process$0, Process$1}
State 0
  processWithLock = {}
  firstRequest = {}
  secondRequest = {}
  stoppedProcess = {}
State 1
  processWithLock = {}
  firstRequest = {Process$1}
  secondRequest = {}
  stoppedProcess = {}
State 2
  processWithLock = {Process$1}
  firstRequest = {}
  secondRequest = {}
  stoppedProcess = {}
State 3
  processWithLock = {Process$1}
  firstRequest = {}
  secondRequest = {}
  stoppedProcess = {Process$1}
```

After `stopProcess`, the lock cannot become free. The predicate `QueueWithStoppedProcess and liveness` therefore has no trace with the step `stopProcess`.

`weakFairness` does not have this problem. After `stopProcess`, the step `releaseLock` is impossible, so weak fairness does not require it. This is why a design gets weak fairness of its steps, and the liveness of the specification is what you check.

Do this check for each fairness predicate that you use in a refinement.

### Machine closure in regular Alloy

Machine closure is also about all ways in which a trace can go on, so no formula of Alloy says it. You can ask whether a step is still possible together with the fairness predicate:

```alloy
run StopWithWeakFairness { QueueWithStoppedProcess and weakFairness and eventually stopProcess } for 2
run StopWithLiveness { QueueWithStoppedProcess and liveness and eventually stopProcess } for 2
```

Alloy finds an instance for the first command and none for the second, so `liveness` excludes the step `stopProcess`. You need such a command for each step. It does not find a step that is excluded in some states and possible in others.

## Value sigs

*A sig with exactly one atom for each value of its fields.*

In the model [reservations.als](../examples/reservations.als), guests book rooms of a hotel. A reservation is a guest, a room and a night:

```alloy
sig Guest, Room, Night {}
value sig Reservation { guest: one Guest, room: one Room, night: one Night }

var sig booked in Reservation {}
```

With 2 guests, 2 rooms and 2 nights there are 8 reservations. These are four of them:

| Atom | `guest` | `room` | `night` |
|---|---|---|---|
| `Reservation$0` | `Guest$0` | `Room$0` | `Night$0` |
| `Reservation$1` | `Guest$1` | `Room$0` | `Night$0` |
| `Reservation$2` | `Guest$0` | `Room$1` | `Night$0` |
| `Reservation$3` | `Guest$1` | `Room$1` | `Night$0` |

`Reservation[g, r, n]` is the reservation of guest `g` for room `r` in night `n`. Give one argument for each field, in their order. A step can use it directly:

```alloy
pred book [g: Guest, r: Room, n: Night] {
  roomIsFree[r, n]
  booked' = booked + Reservation[g, r, n]
}
pred cancel [g: Guest, r: Room, n: Night] {
  Reservation[g, r, n] in booked
  booked' = booked - Reservation[g, r, n]
}
```

With a normal sig, two things can go wrong:

- Two different atoms can have the same guest, room and night. When you cancel one of them, the other is still booked.
- The reservation that a step needs may not exist in the instance. The step is then impossible.

A value sig has exactly one atom for each guest, room and night, so neither can happen.

| Command, for exactly 2 guests, rooms and nights | Result |
|---|---|
| `run HotelIsFull` | An instance, in which every room is booked in every night |
| `check RoomHasOneGuestPerNight` | No counterexample |
| `check GuestHasOneRoomPerNight` | A counterexample: a guest books two rooms for the same night |

### A field with a set

A field can also have a set:

```alloy
value sig Party { guests: some Guest }
```

`Party[a + b]` is the party of the guests `a` and `b`. With 2 guests there are 3 parties: `a` alone, `b` alone, and both.

### The scope

Without a scope for `Reservation`, the scope is the number of values, which is 2 × 2 × 2 = 8 here. This happens when there are at most 64 values.

A smaller scope leaves out values. A formula that uses a missing value is false, so a step can be impossible and a counterexample can be missing. The last command of the model shows this:

```alloy
check GuestHasOneRoomInSmallScope {
  always all g: Guest, n: Night | lone b: booked | b.guest = g and b.night = n
} for exactly 2 Guest, exactly 2 Room, exactly 2 Night, 1 Reservation
```

Alloy finds no counterexample, although it finds one for the same check with all reservations. It gives this warning:

```text
Reservation can have 8 values in this scope, but its scope is 1.
A formula that uses a value that is not there is false, so that steps and counterexamples can be missing.
```

### Reservations in regular Alloy

When each field has one atom, you do not need a value sig. A reservation can be a tuple of a relation, as in [reservationsInRegularAlloy.als](../examples/reservationsInRegularAlloy.als):

```alloy
one sig Hotel { var booked: Guest -> Room -> Night }

pred book [g: Guest, r: Room, n: Night] {
  roomIsFree[r, n]
  booked' = booked + Hotel -> g -> r -> n
}
```

The commands give the same answers as with the value sig, and there is no scope for reservations. Use this when a reservation is only a member of `booked`. Use the value sig when a reservation is an atom that other sigs refer to, for example an invoice with a set of reservations.

### Sets in regular Alloy

A tuple cannot contain a set, so for the parties you need a sig and facts. This is [partiesInRegularAlloy.als](../examples/partiesInRegularAlloy.als):

```alloy
sig Party { guests: some Guest }

// Two parties do not have the same guests.
fact { all disj a, b: Party | a.guests != b.guests }
// There is a party of each guest alone, and of each party with one guest more.
fact { all g: Guest | some p: Party | p.guests = g }
fact { all p: Party, g: Guest | some q: Party | q.guests = p.guests + g }

run AllParties { #Party = 7 } for exactly 3 Guest, 7 Party, 5 Int
```

| | Regular Alloy | `value sig Party { guests: some Guest }` |
|---|---|---|
| Facts to write | 3 | None |
| Scope | You calculate it: 7 parties for 3 guests | Calculated for you |
| Scope that is too small | No instance at all, and no warning. A `check` then finds no counterexample. | A warning with the number of values |
| The party of `a` and `b` | `{ p: Party \| p.guests = a + b }` | `Party[a + b]` |

The direct fact `all s: set Guest | some p: Party | p.guests = s` is not possible: Alloy answers that it requires higher-order quantification that could not be skolemized.

### Rules

- The fields can have sets, relations and other value sigs, but not a sig that changes.
- A value sig cannot be `var`, `one` or `abstract`, cannot extend another sig, and cannot have a fact of its own.
- A fact that forbids some values leaves no instances when there is room for all of them. Use `some Guest` as the type of a field when a set must not be empty.
- Use an exact scope for the sigs in the fields, such as `for exactly 6 Guest`. That is much faster with many values.
- Java Alloy cannot open a model with a value sig.

You can use value sigs in the three checks of this page too.

## When there is no answer

| Message | What to do |
|---|---|
| `The traces have liveness or fairness, which is not covered.` | *Check Reachability* and *Check Machine Closure* examine traces without fairness. Choose the predicate without it, such as `Queue` and not `FairQueue`. |
| `The predicate to reach has ' or after, which is not covered.` | Write a predicate about one state, such as `some stoppedProcess` and not `stopProcess`. |
| `… follows from …, because … has no trace in this scope.` | The detailed predicate is impossible in this scope, so nothing was compared. Do a `run` of it first. |
