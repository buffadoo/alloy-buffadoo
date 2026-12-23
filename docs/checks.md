# Refinement, reachability, machine closure and value sigs

Start a check from the Command Palette, for example with *Alloy: Check Refinement*.

## Check Refinement

You often start with a coarse model and add details later. *Check Refinement* checks that every trace of the detailed model is still an instance of a trace of the coarse model.

Take a hotel with key cards, as in [roomKeys.als](../examples/roomKeys.als). The coarse model, `RoomOccupancy`, describes which guest has a room and who is inside. When a room is assigned to a guest, nobody else can enter it.

The detailed models describe how the hotel does this. When a guest checks in, the desk puts a new key on a card, and the guest opens the door with that card. The lock must also get the new key, and the two detailed models do that in different ways.

In `LocksWithoutConnection`, the lock gets the new key from the card, when the guest first opens the door.

The check finds a problem with this. A guest checks in, never opens the door, and checks out. The room is assigned to someone else, but the card of the first guest still opens the door:

![The trace of four steps, after which the room is assigned to Guest1 and Guest2 is inside](images/roomKeys.png)

In `LocksWithConnection`, the desk sends the new key to the lock when the guest checks in. Old cards then no longer open the door, and the check finds no counterexample.

Only the detailed models use `Guest.card`, `Lock.key` and `Desk.issued`. Select them as hidden variables, so that the check compares only who has the room and who is inside.

For this example, `check { LocksWithoutConnection implies RoomOccupancy }` in regular Alloy finds the same problem. You need *Check Refinement* when the coarse model has a variable that the detailed model does not have. [details.md](details.md) has an example.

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
