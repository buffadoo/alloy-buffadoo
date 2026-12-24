# Refinement, reachability, machine closure and value sigs

Start a check from the Command Palette, for example with *Alloy: Check Refinement*.

## Check Refinement

With refinement it is possible to include progressive insight in a model. You start with a coarse model, and add details when you know more. *Check Refinement* is then used to check that every trace of the detailed model is still an instance of a trace of the coarse model.

Let's take a [hotel room](../examples/roomKeys.als) as an example. We start with a coarse model: a guest checks in, enters the room, leaves it and checks out. Guests can only enter their own room.

Later we know how the guest opens the door, and include that in a detailed model. The guest receives a key card at check-in, and can open the door with it until check-out. This is a trace of the detailed model:

![A trace of four steps: checkIn, enter, leave and checkOut. At check-in, the room is assigned to the guest, who receives a card with a key for that room](images/roomKeysStay.png)

If you leave out the card, you see the coarse model again:

| Detailed model | Coarse model |
|---|---|
| Check in and receive a key card | Check in |
| Open the door with the card and enter the room | Enter the room |
| Leave the room | Leave the room |
| Check out, after which the card no longer works | Check out |

*Check Refinement* finds no counterexample, so this is true for every trace of the detailed model.

In another detailed model, the guest can still open the door with the card after check-out. This model does not refine the coarse model. In the counterexample, a guest enters the room with the old card. Click the card of the check to see the trace. A red text marks the step that the coarse model does not allow:

![The trace of three steps, after which a guest is inside a room that is assigned to nobody](images/roomKeys.png)

## Check Reachability

With reachability it is possible to check that something can always happen again. In a hotel, for example, a room must always be able to become free again.

We start with a [model](../examples/room.als) in which a guest checks in and checks out. The guest can also damage the room, and then the staff repairs it. *Check Reachability* finds no counterexample: from every state of the hotel, there are steps after which the room is free.

Now we leave out the repair. In the counterexample, a guest checks in and damages the room. After that, the room can never become free again.

A guest who stays in the room for a long time is not a counterexample, because the guest can still check out.

## Check Machine Closure

In a model of a hotel, a guest can stay in the room forever. You often want to leave out such traces, and add an assumption for that. With machine closure it is possible to check that the assumption does not leave out more than you want.

We take the [same hotel](../examples/room.als), in which a damaged room is not repaired, and assume that no guest stays in the room forever. *Check Machine Closure* finds no counterexample: a guest can still check in, check out and damage the room.

Now we assume instead that the room always becomes free again. This also leaves out the guest who stays forever. But in the counterexample, a guest checks in and damages the room. The room does not become free after that, so the assumption leaves out every trace with a damaged room. If you use this assumption in a `check`, you do not find the problems with damaged rooms.

## Value sigs

With a value sig it is possible to use a set as an atom. There is exactly one atom for each set.

Let's take [groups of guests](../examples/groups.als) as an example. The guests of a group check in together, and the group is the set of its guests:

```alloy
value sig Group { guests: some Guest }
```

`Group[alice + bob]` is the group of Alice and Bob. They check in, check out, and come back later:

```alloy
checkIn[Group[alice + bob], room]; checkOut[room]; checkIn[Group[alice + bob], room]
```

It is the same group both times, because it has the same guests.

With an ordinary sig, this is not so. There can be two groups of Alice and Bob, or none at all.

A value sig can also have more than one field. There is then one atom for each combination of values.

## Possible steps

With `enabled` you can say that a step is possible. `enabled takeKnife[cook]` is true in a state when the cook can take the knife there, also when something else happens in the trace.

Let's take a [kitchen](../examples/kitchen.als) as an example. Two cooks share one knife and one cutting board. A cook needs both to prepare a meal, and then puts both back. We want to know whether the cooks can wait for each other forever:

```alloy
check SomeCookCanActWithKnifeFirst { KnifeFirst implies always enabled stepWithKnifeFirst } for exactly 2 Cook
```

When each cook takes the knife first and then the board, there is no counterexample: in every state, some cook can do something. When the cooks take the tools in any order, there is a counterexample. One cook takes the knife and the other takes the board, and both wait for the other tool.

## Fair steps

With `fair` you can check that something always happens in the end. `fair step` means: if the step stays possible from some moment on, it happens again and again. This is weak fairness, `WF` in TLA+.

In the [kitchen](../examples/kitchen.als), we want to know whether the cooking continues:

```alloy
check CookingContinues { KnifeFirst implies cookingContinues } for exactly 2 Cook
check CookingContinuesWhenFair { KnifeFirst and fair stepWithKnifeFirst implies cookingContinues } for exactly 2 Cook
```

Without `fair`, there is a counterexample: the cooks can take the knife, but nobody does anything any more. With `fair`, there is no counterexample.

## Within a number of steps

With `within` you can check that something happens soon enough. `within 2 F` means: `F` is true now, or in one of the next 2 states.

In the [kitchen](../examples/kitchen.als), we want to know how long a cook keeps the knife when the cooks take a step each time:

```alloy
check KnifeIsBackWithinOneStep { NoWaiting implies always within 1 no Knife.usedBy } for exactly 2 Cook
check KnifeIsBackWithinTwoSteps { NoWaiting implies always within 2 no Knife.usedBy } for exactly 2 Cook
```

For 1 step, there is a counterexample: the cook who has the knife first takes the board, and then puts both back. For 2 steps, there is no counterexample.

`within` counts steps, not seconds. `fair` does not give a maximum number of steps.

### Timing a scenario

With `within` you can time a scenario. It counts steps. When each step in your model stands for the same time, such as an hour, it is a time limit.

Let's take a [stay in a hotel](../examples/timedStay.als) as an example, in which each step stands for one hour. A guest checks in, and checks out at most 4 hours later. The room is cleaned at most 2 hours after that:

```alloy
run ShortStay { checkIn and within 4 (checkOut and within 2 clean) } for 3 but 8 steps
```

You can also ask for a stay of more than 4 hours:

```alloy
run LongStay { checkIn and not within 4 checkOut and eventually checkOut } for 3 but 8 steps
```

- Every step takes the same time, so checking in also takes an hour. The model has a step in which an hour passes and nothing changes.
- Choose the longest time for a step that still shows the difference that you want to see. A day in hours needs 24 steps, and a day in minutes needs 1440 steps, which is too many in practice.
- You need a clock in the model when the steps take different amounts of time.

## What stays the same

In Alloy, a step that does not mention a field leaves it free: the field can get any value. You therefore write in each step what stays the same. With `frame auto`, Alloy does this for you. Only what has a prime can change, and everything else stays the same.

Let's take a [room with a heater](../examples/heating.als) as an example. The guest switches the heater on and off, and chooses the temperature that they want. We want to know whether the chosen temperature changes only when the guest chooses another one:

```alloy
pred switchOn frame auto except Room.temperature {
  Room.heater = Off
  Room.heater' = On
}
```

| Variable | In the step `switchOn` |
|---|---|
| `heater` | It has a prime, so it can change. The step says that it becomes `On`. |
| `temperature` | It is after `except`, so it can change. The temperature in the room also depends on the weather. |
| `setting` | It stays the same. |

With `frame auto`, there is no counterexample. Without `frame auto`, there is a counterexample: the chosen temperature changes when the guest switches the heater on.

## More

You can run all these examples yourself. [details.md](details.md) describes how, and has more examples.
