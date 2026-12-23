# How to run the checks, and more examples

[checks.md](checks.md) explains what each feature is for. This page describes how you run the examples yourself, and what you need to know when you use the features in your own model.

## Start a check

Open the model and choose the check in the Command Palette. You then choose the predicates and give a scope, in the same way as after `for` in a command. The answer is only for that scope.

You can only choose predicates without parameters. The facts of the model are always included.

## Check Refinement

Open [roomKeys.als](../examples/roomKeys.als) to run the example with the key cards:

| Question | Answer |
|---|---|
| The detailed predicate | `LocksWithConnection` |
| The coarse predicate | `RoomOccupancy` |
| The variables to hide | `Guest.card`, `Card.room`, `Card.key`, `Lock.currentKey` and `Desk.issued` |
| What to compare | Only the steps that change a visible variable, as in TLA+ |
| Scope | `2 but 1 Room, 3 Key` |

There is no counterexample. For the counterexample with the old card, choose `LocksWithoutConnection` as the detailed predicate.

You hide the variables that only one of the two predicates is about. The coarse model is not about cards and keys, so you hide those.

A detailed model often has extra steps that change only hidden variables. With the first choice for what to compare, you leave out those steps. With *Each state*, you compare the two traces state by state.

**A hidden variable in the coarse model.** In [hotel.als](../examples/hotel.als), a guest reserves a room at booking and gets that room at arrival. In the detailed model, the hotel chooses the room only when the guest arrives. The guest does not notice the difference, so `RoomSelectedAtArrival` refines `RoomSelectedAtBooking` when you hide `Guest.reservedRoom`. When the guest can get another room later, as in `RoomCanChange`, there is a counterexample. The scope is `exactly 2 Room`.

**Something that must happen.** In [lock.als](../examples/lock.als), processes wait in a queue for a lock. In the coarse model `LockUse`, a process takes the lock and releases it before another process takes it. `QueueUse` refines this model. In `LockWithLiveness`, each process must also release the lock at some time. `FairQueue` refines that model, but `QueueUse` does not, because a process can keep the lock forever. Hide `Queue.firstRequest`, `Queue.secondRequest` and `stoppedProcess`, and use the scope `2`.

**In regular Alloy.** You can write `check { LocksWithoutConnection implies RoomOccupancy }`, and get the same counterexample. When the hidden variable is in the coarse model, as in the example with the reserved room, a `check` has a counterexample although the detailed model refines the coarse one.

## Check Reachability

Open [room.als](../examples/room.als), and choose `RoomIsFree` as the predicate to reach. Then choose the traces of `HotelWithRepair`. There is no counterexample. With `HotelWithoutRepair`, you get the counterexample in which a guest damages the room. You can leave the scope empty.

The predicate to reach describes one state, so you cannot use `'` or `after` in it. The traces cannot have liveness or fairness.

**In regular Alloy.** `check { HotelWithRepair implies always eventually RoomIsFree }` has a counterexample, although the staff repairs the room: a guest never checks out.

## Check Machine Closure

Open [room.als](../examples/room.als), choose the assumption `NoGuestStaysForever`, and then the traces of `HotelWithoutRepair`. There is no counterexample. With `RoomIsAlwaysFreeAgain`, you get the counterexample in which a guest damages the room. You can leave the scope empty.

The assumption can have liveness and fairness, but the traces cannot.

**In regular Alloy.** `check { HotelWithoutRepair and RoomIsAlwaysFreeAgain implies DamagedRoomIsRepaired }` finds no counterexample, although nobody repairs the room. You do not see that the assumption is the reason.

## Value sigs

**More than one field.** In [reservations.als](../examples/reservations.als), a guest books a room for a night. A reservation is the combination of the three:

```alloy
value sig Reservation { guest: one Guest, room: one Room, night: one Night }
```

You write `Reservation[alice, room, night]`, with one argument for each field and in the same order. When no field has a set, as here, you can often use a relation such as `booked: Guest -> Room -> Night` instead.

**What you can declare.** The fields can have sets, relations and other value sigs, but not a sig that changes. You cannot declare a value sig as `var`, `one` or `abstract`, let it extend another sig, or give it a fact of its own.

**The scope.** You do not need to give a scope for a value sig with at most 64 values. With more values, it gets the default scope of the command, and when the command has none, you must give one. An exact scope for the sigs in the fields is then much faster.

When you give a scope that is too small, some values are missing and you get a warning. Steps and counterexamples can then be missing too.

**Leaving out values.** To leave out the empty group, write `some Guest` as the type of the field. Do not write a fact for this, because the model then has no instances.

**Without a value sig.** In [groupsInRegularAlloy.als](../examples/groupsInRegularAlloy.als), you see the same groups in regular Alloy. You write three facts, and calculate the number of groups for the scope. When you make the scope too small, there are no instances and you get no warning.

## When there is no answer

| Message | What to do |
|---|---|
| `The traces have liveness or fairness, which is not covered.` | Choose traces without fairness, such as `QueueUse` instead of `FairQueue`. |
| `The predicate to reach has ' or after, which is not covered.` | Choose a predicate about one state. |
| `… because … has no trace in this scope.` | There was nothing to check. Do a `run` of the predicate first, and correct the model or the scope. |

When a check takes too long, stop it and try a smaller scope.
