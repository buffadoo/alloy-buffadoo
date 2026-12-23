# Refinement, reachability, machine closure and value sigs

Start a check from the Command Palette, for example with *Alloy: Check Refinement*.

## Check Refinement

With refinement it is possible to check that every trace of a detailed model is an instance of a trace of a coarse model.

Let's take a hotel room as an example. We start with a coarse model, in which the room is assigned to a guest and nobody else can then enter it.

Then we make a detailed model, in which the room has a lock that is opened with a key card. At check-in, the guest receives a card with a new key. The key of the lock is replaced when the guest first opens the door.

This detailed model does not refine the coarse model. In the counterexample, a guest checks in, never opens the door, and checks out. The room is then assigned to the next guest, but the first guest can still enter it:

![The trace of four steps, after which the room is assigned to Guest1 and Guest2 is inside](images/roomKeys.png)

When the key of the lock is replaced at check-in, there is no counterexample.

The model is [roomKeys.als](../examples/roomKeys.als). [details.md](details.md#check-refinement) describes how to run this check.

## Check Reachability

With reachability it is possible to check that a state can be reached from every other state.

In [room.als](../examples/room.als), a room is free, occupied or broken, and no step repairs a broken room. The check of `RoomIsFree` gives this counterexample:

> Free → Occupied → Broken

In regular Alloy, `check { always eventually Room.state = Free }` gives a different counterexample: a guest who never leaves. It does not show that a broken room stays broken.

## Check Machine Closure

With machine closure it is possible to check that a fairness assumption does not make a start of a trace impossible.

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
