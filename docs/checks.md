# Refinement, reachability, machine closure and value sigs

Start a check from the Command Palette, for example with *Alloy: Check Refinement*. The three checks examine traces of any length.

## Check Refinement

*Check Refinement* checks that every trace of a detailed model is an instance of a trace of a coarse model.

In [checkIn.als](../examples/checkIn.als), the coarse model `RoomUse` has two steps: a guest enters the empty room, and the guest leaves it. The detailed model `CheckIn` also has the desk and the payment:

| Step of `CheckIn` | Step of `RoomUse` |
|---|---|
| A guest comes to the desk. | |
| The guest pays. | |
| The guest enters the room. | A guest enters the empty room. |
| The guest leaves the room. | The guest leaves the room. |

`CheckIn` refines `RoomUse` when you hide `Desk.guest` and `Desk.guestWhoPaid`. `CheckInWhileOccupied` does not: in its counterexample, a second guest enters while the first one is still in the room.

In regular Alloy, `check { CheckIn implies RoomUse }` gives a counterexample at the desk, because `RoomUse` has no step in which nobody enters or leaves. You must add such a step to `RoomUse`.

## Check Reachability

*Check Reachability* checks that a state can be reached from every other state.

In [room.als](../examples/room.als), a room is free, occupied or broken, and no step repairs a broken room. The check of `RoomIsFree` gives this counterexample:

> Free → Occupied → Broken

In regular Alloy, `check { always eventually Room.state = Free }` gives a different counterexample: a guest who never leaves. It does not show that a broken room stays broken.

## Check Machine Closure

*Check Machine Closure* checks that a fairness assumption does not make a start of a trace impossible.

In [room.als](../examples/room.als), two predicates exclude a guest who never leaves:

```alloy
pred RoomIsAlwaysFreeLater { always eventually Room.state = Free }
pred LeavingIsFair { (eventually always Room.state = Occupied) implies always eventually leave }
```

`LeavingIsFair` is machine-closed. `RoomIsAlwaysFreeLater` is not, because it also excludes every trace in which the room breaks:

> Free → Occupied → Broken

In regular Alloy, you do not see this. `check { RoomIsAlwaysFreeLater implies BrokenRoomIsRepaired }` gives no counterexample, although no step repairs the room.

## Value sigs

A value sig has exactly one atom for each value of its fields.

In [groups.als](../examples/groups.als), there is one group for each set of guests, and `Group[a + b]` is the group of the guests `a` and `b`:

```alloy
value sig Group { guests: some Guest }
```

In regular Alloy, you write three facts and calculate the scope, as in [groupsInRegularAlloy.als](../examples/groupsInRegularAlloy.als). When no field has a set, a relation such as `booked: Guest -> Room -> Night` is usually enough.

## More

[details.md](details.md) has the rules, an example with a lock and a queue, and what to do when a check gives no answer.
