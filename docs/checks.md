# Refinement, reachability, machine closure and value sigs

Each part has a small model of a hotel. It shows the question, what regular Alloy answers, and what the extension answers. The page [details.md](details.md) has the rules and larger examples.

| Question | Use |
|---|---|
| Can this still happen? | [Check Reachability](#check-reachability) |
| Does my assumption hide a problem? | [Check Machine Closure](#check-machine-closure) |
| Is every detailed trace an instance of a coarse trace? | [Check Refinement](#check-refinement) |
| Are two things with the same values the same thing? | [Value sigs](#value-sigs) |

The first two parts use the same model, [room.als](../examples/room.als). A room is free, occupied or broken:

```alloy
fact {
  room = Free
  always (room' = room
    or (room = Free and room' = Occupied)
    or (room = Occupied and room' = Free)
    or (room = Occupied and room' = Broken))
}
```

There is a mistake in this model: nobody repairs a broken room.

## Check Reachability

**Question:** can the room always become free again?

**Regular Alloy:**

```alloy
check { always eventually room = Free }
```

| Counterexample | |
|---|---|
| State 0 | `Free` |
| State 1, repeated | `Occupied` |

This says that a guest can stay forever. That is allowed, and it is not the mistake.

**Check Reachability** of `pred RoomIsFree { room = Free }`:

| Counterexample | |
|---|---|
| State 0 | `Free` |
| State 1 | `Occupied` |
| State 2 | `Broken` |

This is the mistake: after `Broken`, the room cannot become free any more.

**What you gain:** regular Alloy asks whether something *will* happen. This check asks whether it still *can* happen.

## Check Machine Closure

**Question:** guests always leave in the end. Can I safely assume that?

```alloy
pred GuestsAlwaysLeave { always eventually room = Free }
```

**Regular Alloy:**

```alloy
check { GuestsAlwaysLeave implies always room != Broken }
```

Alloy finds no counterexample. So with this assumption a room never breaks, although the model has a step in which it breaks. The assumption hides the mistake, and Alloy does not tell you.

**Check Machine Closure** of `GuestsAlwaysLeave`:

| Counterexample | |
|---|---|
| State 0 | `Free` |
| State 1 | `Occupied` |
| State 2 | `Broken` |

This says: your assumption is impossible after these states, so it removes them from the model.

**What you gain:** you see when an assumption removes behaviour that you wanted to check.

## Check Refinement

**Question:** is every trace of my detailed model an instance of a trace of my coarse model?

The model is [checkIn.als](../examples/checkIn.als). **The coarse model** knows only who is in the room. A guest enters an empty room, or leaves the room:

```alloy
pred RoomUse {
  no guestInRoom
  always (guestInRoom' = guestInRoom or no guestInRoom or no guestInRoom')
}
```

**The detailed model** `CheckIn` also knows who is at the desk and who paid. This is one of its traces. The last column is the same trace without the details:

| State | Detailed step | `guestAtDesk` | `guestWhoPaid` | `guestInRoom` | Coarse step |
|---|---|---|---|---|---|
| 0 | | | | | |
| 1 | `comeToDesk` | Guest 1 | | | nothing changes |
| 2 | `pay` | Guest 1 | Guest 1 | | nothing changes |
| 3 | `enterRoom` | | | Guest 1 | a guest enters the empty room |
| 4 | `leaveRoom` | | | | the guest leaves the room |

Without the details, this is a trace of `RoomUse`. **Check Refinement** of `CheckIn` against `RoomUse`, with `guestAtDesk` and `guestWhoPaid` hidden, answers that this is so for every trace of `CheckIn`.

**A detailed model that is wrong:** in `CheckInToOccupiedRoom`, a guest can also enter the room when another guest is in it. *Check Refinement* finds a trace that ends with this step:

| | `guestInRoom` | Coarse step |
|---|---|---|
| Before | Guest 1 | |
| After | Guest 0 | not possible in `RoomUse` |

**Regular Alloy** answers this question just as well:

```alloy
check { CheckIn implies RoomUse }
```

This works because the detailed model has all variables of the coarse model. It does not work when the coarse model has a variable of its own. The [details](details.md#which-variables-to-hide) have an example.

**What you gain:** the coarse model can have variables that the detailed model does not have. The counterexample shows only the coarse variables.

## Value sigs

**Question:** I cancel a reservation. Is the room then free?

The model is [cancel.als](../examples/cancel.als):

```alloy
sig Guest, Room {}
value sig Reservation { guest: one Guest, room: one Room }

check NothingIsLeft {
  all booked: set Reservation, cancelled: booked |
    no other: booked - cancelled | other.guest = cancelled.guest and other.room = cancelled.room
} for 2
```

**Regular Alloy**, so without the word `value`, finds a counterexample:

| Reservation | `guest` | `room` | |
|---|---|---|---|
| `Reservation$0` | `Guest$0` | `Room$0` | still booked |
| `Reservation$1` | `Guest$0` | `Room$0` | cancelled |

The same guest has the same room twice. In regular Alloy these are two different reservations.

**With `value`** there is only one reservation for each guest and room. Alloy finds no counterexample.

**What you gain:** one word in the place of extra facts. You can also write `Reservation[g, r]` for the reservation of guest `g` for room `r`.

## When regular Alloy is enough

- You want to know whether something always happens, or whether it can happen once: use `check` and `run`.
- The detailed model has all variables of the coarse model: use `check { Detailed implies Coarse }`.
- You only need to know which guest has which room: use a relation, `booked: Guest -> Room`.

[More examples and all rules](details.md)
