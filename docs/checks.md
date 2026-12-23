# Refinement, reachability, machine closure and value sigs

This page explains four features that Java Alloy does not have. The models are in the folder [examples](../examples), so that you can open them and do the same checks.

| Question | Feature |
|---|---|
| Is every trace of the design a trace of the specification? | [Check Refinement](#check-refinement) |
| Can a predicate still become true from every state? | [Check Reachability](#check-reachability) |
| Can every start of a trace go on to a trace that satisfies a fairness predicate? | [Check Machine Closure](#check-machine-closure) |
| How do I use a set, or a combination of values, as one atom? | [Value sigs](#value-sigs) |

## How the three checks work

A `check` command looks for a counterexample in traces of at most 10 different states, unless you give another number of steps. The three checks on this page look at traces of any length, because they use the tools of [mCRL2](https://www.mcrl2.org/) to make all states of the model.

- They ask for predicates of the model without parameters. Such a predicate describes complete traces: the first state, and with `always` the steps.
- The facts of the model always apply.
- The answer is for the scope that you give. Write it as after `for` in a command, such as `exactly 2 Process`.
- An exact scope is faster. In the lock below, the refinement with fairness took about 3 seconds for `exactly 3 Process` and 13 seconds for `3`, which also includes 0, 1 and 2 processes.

Start a check with the Command Palette, for example *Alloy: Check Refinement*, and choose the predicates in the lists that open. The answer is a card in the window with the results.

## Check Refinement

*Is every trace of the detailed predicate also a trace of the abstract predicate?*

Use it to compare a design with its specification. The specification has only the variables that matter to the users of the system. The design has more variables.

The model [lock.als](../examples/lock.als) has a lock that at most one process has. This is the specification:

```alloy
pred LockSpecification {
  no processWithLock
  always (no processWithLock or no processWithLock' or processWithLock' = processWithLock)
}
```

Between two processes with the lock there is a state in which no process has it. In the design, a process gets the lock after a request:

```alloy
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
pred LockDesign { start and always step }
```

Here `step` is `requestLock`, `assignLock` or `releaseLock` for a process, or `noChange`.

### A design that refines its specification

| Question | Answer |
|---|---|
| The detailed predicate | `LockDesign` |
| The predicate that it refines | `LockSpecification` |
| The variables to hide | `processesWithRequest`, `stoppedProcess` |
| Scope | `exactly 2 Process` |

```text
LockSpecification follows from LockDesign in this scope, for traces of any length.
```

The step `requestLock` does not change `processWithLock`. `LockSpecification` must allow such a step, and it does with `processWithLock' = processWithLock`. A specification needs a step that changes nothing, because the two traces are compared state by state.

### A design with a mistake

In `LockDesignWithMistake`, the lock can also be assigned without the condition that no process has it. The check against `LockSpecification` gives a counterexample:

```text
LockSpecification does not follow from LockDesignWithMistake. No trace of LockSpecification starts with these states of a trace of LockDesignWithMistake:
Static
  Process = {Process$0, Process$1}
State 0
  processWithLock = {}
State 1
  processWithLock = {}
State 2
  processWithLock = {Process$1}
State 3
  processWithLock = {Process$1}
State 4
  processWithLock = {Process$0}
```

In the step to state 4 the lock changes from one process to the other. The steps to the states 1 and 3 change only a hidden variable: they are requests.

### Which variables to hide

Hide a variable when its value does not matter for the comparison. Two traces are then equal when their other variables are equal in every state.

This is necessary when the abstract predicate restricts a variable that the detailed predicate does not have, or uses in another way. In [hotel.als](../examples/hotel.als) a room is assigned to a guest. The room is selected at arrival, or at booking:

```alloy
var lone sig roomOfGuest in Room {}   // the room of the guest after arrival
var lone sig reservedRoom in Room {}  // the room that is reserved for the guest

pred roomSelectedAtArrival {
  no roomOfGuest and always (roomOfGuest' = roomOfGuest or no roomOfGuest)
}
pred roomSelectedAtBooking {
  no roomOfGuest and one reservedRoom
  always (reservedRoom' = reservedRoom
    and (roomOfGuest' = roomOfGuest or (no roomOfGuest and roomOfGuest' = reservedRoom)))
}
```

| Detailed predicate | Refines | Hidden | Answer |
|---|---|---|---|
| `roomSelectedAtArrival` | `roomSelectedAtBooking` | `reservedRoom` | Yes |
| `roomSelectedAtBooking` | `roomSelectedAtArrival` | `reservedRoom` | Yes |
| `roomSelectedAtArrival` | `roomSelectedAtBooking` | nothing | No: `reservedRoom` can be empty in state 0 |

With `reservedRoom` hidden, each predicate refines the other, so the values of `roomOfGuest` do not show when the room is selected. You do not have to say which value of `reservedRoom` belongs to which state.

A variable that the abstract predicate does not mention, such as `processesWithRequest` in `LockSpecification`, may have any value. Hiding it does not change the answer, but the counterexample does not list it.

### Refinement with fairness and liveness

A specification can also have liveness:

```alloy
pred LiveLockSpecification { LockSpecification and always eventually no processWithLock }
```

`LockDesign` does not refine it, because it has traces in which a process always keeps the lock:

```text
LiveLockSpecification does not follow from LockDesign. This trace of LockDesign is no trace of LiveLockSpecification:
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

The last line says that all later states are equal to state 2. The design needs a fairness predicate:

```alloy
pred lockIsReleased {
  (eventually always some processWithLock) implies always eventually some p: Process | releaseLock[p]
}
pred FairLockDesign { LockDesign and lockIsReleased }
```

`FairLockDesign` refines `LiveLockSpecification`. The section about machine closure checks `lockIsReleased` itself.

## Check Reachability

*Can the predicate still become true from every state of every trace?*

Use it to find states after which something is impossible. The model has this predicate, which is about one state:

```alloy
pred lockIsFree { no processWithLock }
```

| Predicate to reach | Traces to examine | Answer |
|---|---|---|
| `lockIsFree` | `LockDesign` | Yes |
| `lockIsFree` | `LockDesignWithStop` | No |

In `LockDesignWithStop`, the process with the lock can stop. It has no steps after that, so the lock is not released:

```text
lockIsFree cannot be reached from the last of these states of a trace:
Static
  Process = {Process$0, Process$1}
State 0
  processWithLock = {}
  processesWithRequest = {}
  stoppedProcess = {}
State 1
  processWithLock = {}
  processesWithRequest = {Process$1}
  stoppedProcess = {}
State 2
  processWithLock = {Process$1}
  processesWithRequest = {}
  stoppedProcess = {}
State 3
  processWithLock = {Process$1}
  processesWithRequest = {}
  stoppedProcess = {Process$1}
```

`LockDesignWithStop` still refines `LockSpecification`, because the lock never changes directly from one process to another.

Reachability is also different from `eventually`:

| Formula or check | Meaning | For `LockDesign` |
|---|---|---|
| `always eventually lockIsFree` | After each state, every trace has a state in which it is true. | No, a process can always keep the lock. |
| *Check Reachability* of `lockIsFree` | After each state, there is a trace that has a state in which it is true. | Yes, `releaseLock` is possible in each state in which a process has the lock. |

A `run` command answers a third question: whether there is one trace in which it is true.

## Check Machine Closure

*Can every start of a trace still go on to a trace that satisfies the fairness predicate?*

A fairness predicate is about the infinite traces: it says which steps must be taken again and again. It must not exclude a step that the design allows. When it does, checks of the design with this predicate leave out some of its states, and a mistake in those states is not found.

| Fairness predicate | Traces to examine | Answer |
|---|---|---|
| `lockIsReleased` | `LockDesign` | Machine-closed |
| `lockIsReleased` | `LockDesignWithStop` | Not machine-closed |

In `LockDesign`, `releaseLock` is possible in each state in which a process has the lock. So every start of a trace can go on to a trace that satisfies `lockIsReleased`.

For `LockDesignWithStop`, the check gives the same states as the check of reachability above, after this first line:

```text
lockIsReleased is not machine-closed. A trace that starts with these states cannot satisfy it:
```

After `stopProcess`, the lock cannot be released. The predicate `LockDesignWithStop and lockIsReleased` therefore has no trace with the step `stopProcess`.

There are two ways to repair this:

- Change the design, for example with a step that releases the lock of a stopped process.
- Make the fairness predicate weaker. With `some processWithLock - stoppedProcess` in the place of `some processWithLock`, the predicate is machine-closed for `LockDesignWithStop`.

Do this check for each fairness predicate that you use in a refinement.

## Value sigs

*A sig with exactly one atom for each value of its fields.*

In Alloy, two atoms of a normal sig can have the same fields, and an atom with the fields that you need may not exist. This matters when an atom stands for a set, a message or a pair:

- Two atoms with the same members are different atoms.
- A step that needs an atom with certain members is impossible in an instance without that atom.

With a value sig there is exactly one atom for each value. In the model [copies.als](../examples/copies.als) a file is copied to servers, and the set of the servers with a copy is recorded:

```alloy
sig Server {}
value sig ServerSet { members: set Server }

var sig serversWithCopy in Server {}
var sig recordedSets in ServerSet {}

pred recordServers {
  recordedSets' = recordedSets + ServerSet[serversWithCopy]
  serversWithCopy' = serversWithCopy
}
```

`ServerSet[serversWithCopy]` is the server set whose members are `serversWithCopy`. With a normal sig you would write `some s: ServerSet | s.members = serversWithCopy and recordedSets' = recordedSets + s`, and a fact that says that all server sets exist.

| Command, for `exactly 3 Server` | Result |
|---|---|
| `run { eventually setOfAllServersIsRecorded }` | An instance |
| `check { all disj a, b: ServerSet \| a.members != b.members }` | No counterexample |
| `check { always recordedSets.members in serversWithCopy }` | No counterexample |
| `check { always lone recordedSets }` | A counterexample, with two recorded sets |

### More than one field

Give one argument for each field, in their order:

```alloy
value sig Copy { source: one Server, target: lone Server }
```

`Copy[a, b]` is the value with source `a` and target `b`, and `Copy[a, none]` has no target. With 2 servers there are 2 × 3 = 6 values.

### The scope

Three servers have 2 × 2 × 2 = 8 server sets. Without a scope for `ServerSet`, there are 8 atoms. This happens when it takes at most 64 atoms, which is up to 6 servers here.

A smaller scope leaves out values. A formula that uses a missing value is false, so a step can be impossible and a counterexample can be missing. The last command of the model shows this:

```alloy
check AtMostOneSetInSmallScope { always lone recordedSets } for exactly 3 Server, 1 ServerSet
```

Alloy finds no counterexample, although it finds one for the same check with all server sets. It gives this warning:

```text
ServerSet can have 8 values in this scope, but its scope is 1.
A formula that uses a value that is not there is false, so that steps and counterexamples can be missing.
```

### Rules

- The fields can have sets, relations and other value sigs, but not a sig that changes.
- A value sig cannot be `var`, `one` or `abstract`, cannot extend another sig, and cannot have a fact of its own.
- A fact that forbids some values leaves no instances when there is room for all of them. Use `some Server` as the type of a field when a set must not be empty.
- Use an exact scope for the sigs in the fields, such as `for exactly 6 Server`. That is much faster with many values.
- Java Alloy cannot open a model with a value sig.

You can use value sigs in the three checks of this page too.

## When there is no answer

| Message | What to do |
|---|---|
| `The traces have liveness or fairness, which is not covered.` | *Check Reachability* and *Check Machine Closure* examine traces without fairness. Choose the predicate without it, such as `LockDesign` and not `FairLockDesign`. |
| `The predicate to reach has ' or after, which is not covered.` | Write a predicate about one state, such as `some stoppedProcess` and not `stopProcess`. |
| `… follows from …, because … has no trace in this scope.` | The detailed predicate is impossible in this scope, so nothing was compared. Do a `run` of it first. |
