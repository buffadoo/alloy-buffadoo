# Refinement, reachability, machine closure and value sigs

Start a check from the Command Palette, for example with *Alloy: Check Refinement*.

## Check Refinement

*Check Refinement* checks that every trace of a detailed model is an instance of a trace of a coarse model.

In [roomKeys.als](../examples/roomKeys.als), the coarse model `RoomAccess` has guests and rooms. Its rule is: when a room is assigned to a guest, no other guest enters it. The detailed models also have locks, key cards and the desk. They are two designs:

| Design | A lock gets a new key | Refines `RoomAccess` |
|---|---|---|
| `LocksWithoutConnection` | from the card of the next guest who enters | No |
| `LocksWithConnection` | from the desk, when a guest checks in | Yes |

Hide `Guest.card`, `Lock.key` and `Desk.issued`, because `RoomAccess` does not use them. The scope is `exactly 1 Room, exactly 1 Lock, exactly 2 Guest, exactly 3 Key`.

Without the cards, keys and locks, each step of `LocksWithConnection` is a step of `RoomAccess`:

| Step of `LocksWithConnection` | Step of `RoomAccess` |
|---|---|
| The desk puts a new key on the card of the guest, and sends it to the lock. | The room is assigned to the guest. |
| A guest opens the lock with the card, and enters. | A guest enters, and the room is not assigned to another guest. |
| A guest leaves. | A guest leaves. |
| The guest checks out, and keeps the card. | The room is no longer assigned. |

This is not so for `LocksWithoutConnection`. In its counterexample, a guest checks in and checks out without entering the room. The lock therefore does not have the key of this guest yet, and accepts it as the next key. When the room is assigned to another guest, the first guest can still enter it. The picture shows the counterexample of the regular `check` in the visualizer:

![The trace of four steps, after which the room is assigned to Guest0 and Guest1 is inside](images/roomKeys.png)

In regular Alloy, you can write this as `check { LocksWithoutConnection implies RoomAccess }`. That is enough here, because `RoomAccess` has no variables of its own.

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
