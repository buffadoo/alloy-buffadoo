# Refinement, reachability, machine closure and value sigs

Start a check from the Command Palette, for example with *Alloy: Check Refinement*.

## Check Refinement

With refinement it is possible to include progressive insight in a model. You start with a coarse model, and add details when you know more. *Check Refinement* is then used to check that every trace of the detailed model is still an instance of a trace of the coarse model.

Let's take a hotel room as an example. We start with a coarse model: a guest checks in, enters the room, leaves it and checks out. Guests can only enter their own room.

Later we know how the guest opens the door, and include that in a detailed model. The guest receives a key card at check-in, and can open the door with it until check-out. This is a trace of the detailed model:

![A trace of four steps: checkIn, enter, leave and checkOut. At check-in, the room is assigned to the guest, who receives a card with a key for that room](images/roomKeysStay.png)

It is an instance of a trace of the coarse model:

| Detailed model | Coarse model |
|---|---|
| The guest checks in and receives a key card. | The guest checks in. |
| The guest opens the door with the card and enters the room. | The guest enters the room. |
| The guest leaves the room. | The guest leaves the room. |
| The guest checks out, and can no longer open the door with the card. | The guest checks out. |

*Check Refinement* finds no counterexample, so this is so for every trace of the detailed model.

In another detailed model, the guest can still open the door with the card after check-out. This model does not refine the coarse model. In the counterexample, a guest enters the room with the old card:

![The trace of three steps, after which a guest is inside a room that is assigned to nobody](images/roomKeys.png)

The model is [roomKeys.als](../examples/roomKeys.als). [details.md](details.md#check-refinement) describes how to run this check.

## Check Reachability

With reachability it is possible to check that a state can be reached from every other state.

In [room.als](../examples/room.als), a room is free, occupied or broken, and no step repairs a broken room. The check of `RoomIsFree` gives this counterexample:

> Free → Occupied → Broken

In regular Alloy, `check { always eventually Room.state = Free }` gives a different counterexample: a guest who never leaves the room. It does not show that a broken room stays broken.

## Check Machine Closure

With machine closure it is possible to check that a fairness assumption does not make a start of a trace impossible.

In [room.als](../examples/room.als), two predicates exclude a guest who never leaves the room:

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
