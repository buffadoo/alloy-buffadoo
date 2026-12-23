# Refinement, reachability, machine closure and value sigs

This page explains four features that Java Alloy does not have. The models are in the folder [examples](../examples), so that you can open them and do the same checks.

| Question | Feature |
|---|---|
| Does the detailed design do only what the specification allows? | [Check Refinement](#check-refinement) |
| Can this still happen, whatever happened before? | [Check Reachability](#check-reachability) |
| Is my fairness assumption only about what happens in the end? | [Check Machine Closure](#check-machine-closure) |
| How do I use a set, or a combination of values, as one thing? | [Value sigs](#value-sigs) |

## How the three checks work

A `check` command looks for a counterexample in traces of at most 10 different states, unless you give another number of steps. The three checks on this page look at traces of any length, because they use the tools of [mCRL2](https://www.mcrl2.org/) to make all states of the model.

- They ask for predicates of the model without parameters. Such a predicate describes complete traces: the first state, and with `always` the steps.
- The facts of the model always apply.
- The answer is for the scope that you give. Write it as after `for` in a command, such as `exactly 2 Client`.
- An exact scope is faster. In the lock below, the refinement with fairness took about 3 seconds for `exactly 3 Client` and 13 seconds for `3`, which also includes 0, 1 and 2 clients.

Start a check with the Command Palette, for example *Alloy: Check Refinement*, and choose the predicates in the lists that open. The answer is a card in the window with the results.

## Check Refinement

*Is every trace of the detailed predicate also a trace of the abstract predicate?*

Use it to compare a design with its specification. The specification says what the users may see. The design says how it works, and has more variables.

The model [lock.als](../examples/lock.als) has a lock that one client at a time can have. This is the specification:

```alloy
pred Lock { no holder and always (no holder or no holder' or holder' = holder) }
```

The lock goes from free to a client, or from a client to free, but never from one client to another. In the design, clients first wait for the lock:

```alloy
pred request [c: Client] {
  c not in waiting + holder
  waiting' = waiting + c and holder' = holder and crashed' = crashed
}
pred grant [c: Client] {
  c in waiting and no holder
  holder' = c and waiting' = waiting - c and crashed' = crashed
}
pred Queue { start and always step }
```

Here `step` is a request, a grant, a release, or a step that changes nothing.

### A design that refines its specification

| Question | Answer |
|---|---|
| The detailed predicate | `Queue` |
| The predicate that it refines | `Lock` |
| The variables to hide | `waiting`, `crashed` |
| Scope | `exactly 2 Client` |

```text
Lock follows from Queue in this scope, for traces of any length.
```

A step that only changes `waiting` does not change `holder`. `Lock` must allow such a step, and it does with `holder' = holder`. Give a specification a step that changes nothing, because the two traces are compared state by state.

### A design with a mistake

`CarelessQueue` can also give the lock to a waiting client without a look at the holder. The check of `CarelessQueue` against `Lock` gives a counterexample:

```text
Lock does not follow from CarelessQueue. No trace of Lock starts with these states of a trace of CarelessQueue:
Static
  Client = {Client$0, Client$1}
State 0
  holder = {}
State 1
  holder = {}
State 2
  holder = {Client$1}
State 3
  holder = {Client$1}
State 4
  holder = {Client$0}
```

In the step to state 4 the lock goes from one client to the other. The steps to the states 1 and 3 change only hidden variables: a client begins to wait.

### Which variables to hide

Hide a variable when its value does not matter for the comparison. Two traces are then equal when their other variables are equal in every state.

This is necessary when the abstract predicate says something about a variable that has no meaning for the users. In [hotel.als](../examples/hotel.als) a guest gets a room. The hotel chooses it when the guest arrives, or when the guest books:

```alloy
var lone sig told in Room {}      // the room that the guest hears
var lone sig reserved in Room {}  // the room that the hotel keeps for the guest

pred chosenAtArrival { no told and always (told' = told or no told) }
pred chosenAtBooking {
  no told and one reserved
  always (reserved' = reserved and (told' = told or (no told and told' = reserved)))
}
```

| Detailed predicate | Refines | Hidden | Answer |
|---|---|---|---|
| `chosenAtArrival` | `chosenAtBooking` | `reserved` | Yes |
| `chosenAtBooking` | `chosenAtArrival` | `reserved` | Yes |
| `chosenAtArrival` | `chosenAtBooking` | nothing | No: `reserved` can be empty in state 0 |

With `reserved` hidden, each predicate refines the other, so a guest cannot see when the hotel chooses the room. You do not have to say which value of `reserved` belongs to which state. The check finds that itself.

A variable that the abstract predicate does not mention, such as `waiting` in `Lock`, may have any value. Hiding it does not change the answer, but keeps it out of the counterexample.

### Refinement with fairness and liveness

A specification can also say that something happens in the end:

```alloy
pred LockThatGetsFree { Lock and always eventually no holder }
```

`Queue` does not refine it, because a client can keep the lock forever:

```text
LockThatGetsFree does not follow from Queue. This trace of Queue is no trace of LockThatGetsFree:
Static
  Client = {Client$0, Client$1}
State 0
  holder = {}
State 1
  holder = {}
State 2
  holder = {Client$1}
The trace repeats from state 2 on.
```

The last line says that the trace stays in state 2. The design needs an assumption about the clients:

```alloy
pred releasesInTheEnd {
  (eventually always some holder) implies always eventually some c: Client | release[c]
}
pred FairQueue { Queue and releasesInTheEnd }
```

`FairQueue` refines `LockThatGetsFree`. The section about machine closure tells whether `releasesInTheEnd` is a good assumption.

## Check Reachability

*Can the predicate still become true from every state of every trace?*

Use it to find states in which the system is stuck. The model has this predicate, which is about one state:

```alloy
pred isFree { no holder }
```

| Predicate to reach | Traces to examine | Answer |
|---|---|---|
| `isFree` | `Queue` | Yes |
| `isFree` | `CrashingQueue` | No |

In `CrashingQueue`, the client that has the lock can crash, and then never releases it:

```text
isFree cannot be reached from the last of these states of a trace:
Static
  Client = {Client$0, Client$1}
State 0
  holder = {}
  waiting = {}
  crashed = {}
State 1
  holder = {}
  waiting = {Client$1}
  crashed = {}
State 2
  holder = {Client$1}
  waiting = {}
  crashed = {}
State 3
  holder = {Client$1}
  waiting = {}
  crashed = {Client$1}
```

`CrashingQueue` still refines `Lock`, because the lock never goes from one client to another. The two checks answer different questions.

Reachability is also different from `eventually`:

| Formula or check | Meaning | For `Queue` |
|---|---|---|
| `eventually isFree` after each state | It always happens. | No, a client can keep the lock. |
| *Check Reachability* of `isFree` | It stays possible. | Yes, the client can always release the lock. |

A `run` command answers a third question: whether there is one trace in which it happens.

## Check Machine Closure

*Can every start of a trace still go on to a trace that satisfies the fairness predicate?*

A fairness predicate is an assumption about what happens in the end, such as "a client does not keep the lock forever". It must not forbid a step that the design allows. When it does, you leave out behaviour without seeing it, and other checks can miss a mistake.

| Fairness predicate | Traces to examine | Answer |
|---|---|---|
| `releasesInTheEnd` | `Queue` | Machine-closed |
| `releasesInTheEnd` | `CrashingQueue` | Not machine-closed |

In `Queue`, the client that has the lock can always release it. So whatever happened before, the trace can go on in a way that satisfies the assumption.

In `CrashingQueue`, the check gives the same states as the check of reachability above, with this first line:

```text
releasesInTheEnd is not machine-closed. A trace that starts with these states cannot satisfy it:
```

After the crash, the client cannot release the lock. With `CrashingQueue and releasesInTheEnd` you would therefore have a model in which the client that has the lock never crashes. The predicate looks like fairness, but it removes the step `crash`.

There are two ways to repair this:

- Change the design, for example with a step that takes the lock from a crashed client.
- Make the assumption weaker, so that it is only about clients that did not crash. With `some holder - crashed` in the place of `some holder`, the predicate is machine-closed for `CrashingQueue`.

Do this check for each fairness predicate that you use in a refinement.

## Value sigs

*A sig with exactly one atom for each value of its fields.*

In Alloy, two atoms of a normal sig can have the same fields, and an atom with the fields that you need may not exist. Both give problems when you use an atom for a set, a message or a pair:

- Two groups with the same members are different groups.
- A step that needs the group of all voters is impossible when that group is not in the instance.

A value sig solves both. This is the model [voting.als](../examples/voting.als), in which nodes vote and the group of the voters is recorded:

```alloy
sig Node {}
value sig Group { members: set Node }

var sig voted in Node {}
var sig recorded in Group {}

pred record { recorded' = recorded + Group[voted] and voted' = voted }
```

`Group[voted]` is the group whose members are the nodes in `voted`. With a normal sig you would write `some g: Group | g.members = voted and recorded' = recorded + g`, and a fact that says that all groups exist.

| Command, for `exactly 3 Node` | Result |
|---|---|
| `run { eventually everyoneIsRecorded }` | An instance |
| `check { all disj a, b: Group \| a.members != b.members }` | No counterexample |
| `check { always recorded.members in voted }` | No counterexample |
| `check { always lone recorded }` | A counterexample: two groups are recorded one after the other |

### More than one field

Give one argument for each field, in their order:

```alloy
value sig Vote { from: one Node, choice: lone Node }
```

`Vote[n, m]` is the vote of `n` for `m`, and `Vote[n, none]` is the vote of `n` for nobody. With 2 nodes there are 2 × 3 = 6 votes.

### The scope

Three nodes have 2 × 2 × 2 = 8 groups. Without a scope for `Group`, the extension makes all 8 atoms. It does this when that takes at most 64 atoms, which is up to 6 nodes here.

A smaller scope leaves out values. A formula that uses a missing value is false, so a step can be impossible and a counterexample can be missing. The last command of the model shows this:

```alloy
check TooFewGroups { always lone recorded } for exactly 3 Node, 1 Group
```

Alloy finds no counterexample, although the same check with all groups has one. It gives this warning:

```text
Group can have 8 values in this scope, but its scope is 1.
A formula that uses a value that is not there is false, so that steps and counterexamples can be missing.
```

### Rules

- The fields can have sets, relations and other value sigs, but not a sig that changes.
- A value sig cannot be `var`, `one` or `abstract`, cannot extend another sig, and cannot have a fact of its own.
- A fact that forbids some values leaves no instances when there is room for all of them. Use `some Node` as the type of a field when a set must not be empty.
- Use an exact scope for the sigs in the fields, such as `for exactly 6 Node`. That is much faster with many values.
- Java Alloy cannot open a model with a value sig.

You can use value sigs in the three checks of this page too.

## When there is no answer

| Message | What to do |
|---|---|
| `The traces have liveness or fairness, which is not covered.` | *Check Reachability* and *Check Machine Closure* examine traces without fairness. Choose the predicate without it, such as `Queue` and not `FairQueue`. |
| `The predicate to reach has ' or after, which is not covered.` | Write a predicate about one state, such as `some crashed` and not `crash`. |
| `… follows from …, because … has no trace in this scope.` | The detailed predicate is impossible in this scope, so the answer says nothing about your design. Do a `run` of it first. |
