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

With reachability it is possible to check that something can always happen again. In a hotel, for example, a room must always be able to become free again.

We start with a model in which a guest checks in and checks out. The guest can also damage the room, and then the staff repairs it. *Check Reachability* finds no counterexample: from every state of the hotel, there are steps after which the room is free.

Now we leave out the repair. In the counterexample, a guest checks in and damages the room. After that, the room can never become free again.

A guest who stays in the room for a long time is not a counterexample, because the guest can still check out.

The model is [room.als](../examples/room.als). [details.md](details.md#check-reachability) describes how to run this check.

## Check Machine Closure

In a model of a hotel, a guest can stay in the room forever. You often want to leave out such traces, and add an assumption for that. With machine closure it is possible to check that the assumption does not leave out more than you want.

We take the hotel in which a damaged room is not repaired, and assume that no guest stays in the room forever. *Check Machine Closure* finds no counterexample: a guest can still check in, check out and damage the room.

Now we assume instead that the room always becomes free again. This also leaves out the guest who stays forever. But in the counterexample, a guest checks in and damages the room. The room does not become free after that, so the assumption leaves out every trace with a damaged room. If you use this assumption in a `check`, you do not find the problems with damaged rooms.

The model is [room.als](../examples/room.als). [details.md](details.md#check-machine-closure) describes how to run this check.

## Value sigs

With a value sig it is possible to use a set as an atom. There is exactly one atom for each set.

Let's take groups of guests as an example. The guests of a group check in together, and the group is the set of its guests:

```alloy
value sig Group { guests: some Guest }
```

`Group[a + b]` is the group of the guests `a` and `b`. They check in, check out, and come back later:

```alloy
checkIn[Group[a + b], r]; checkOut[r]; checkIn[Group[a + b], r]
```

It is the same group both times, because it has the same guests.

With an ordinary sig, this is not so. There can be two groups with the same guests, or no group at all for the guests `a` and `b`.

A value sig can also have more than one field. There is then one atom for each combination of values.

The model is [groups.als](../examples/groups.als). [details.md](details.md#value-sigs) describes how to do this without a value sig.

## More

[details.md](details.md) has the rules, more examples, and what to do when a check gives no answer.
