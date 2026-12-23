# Four questions that regular Alloy does not answer well

Each part has a small model of a hotel. It shows the question, what regular Alloy answers, and what the extension answers. The page [details.md](details.md) has the rules and larger examples.

| Question | Use |
|---|---|
| Can this still happen? | [Check Reachability](#check-reachability) |
| Does my assumption hide a problem? | [Check Machine Closure](#check-machine-closure) |
| Do two designs look the same from the outside? | [Check Refinement](#check-refinement) |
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

**Question:** a hotel can select the room when the guest books, or when the guest arrives. Does the guest see a difference?

The model is [hotel.als](../examples/hotel.als). The guest sees only `assignedRoom`. The variable `reservedRoom` is internal to the hotel:

```alloy
pred RoomSelectedAtArrival {
  no assignedRoom and always (assignedRoom' = assignedRoom or no assignedRoom)
}
pred RoomSelectedAtBooking {
  no assignedRoom and one reservedRoom
  always (reservedRoom' = reservedRoom
    and (assignedRoom' = assignedRoom or (no assignedRoom and assignedRoom' = reservedRoom)))
}
```

**Regular Alloy:**

```alloy
check { RoomSelectedAtArrival implies RoomSelectedAtBooking }
```

Alloy finds a counterexample, but only because `reservedRoom` is empty in it. The guest does not see that variable, so this does not answer the question.

**Check Refinement** of `RoomSelectedAtArrival` against `RoomSelectedAtBooking`, with `reservedRoom` hidden:

```text
RoomSelectedAtBooking follows from RoomSelectedAtArrival in this scope, for traces of any length.
```

The check in the other direction gives the same answer. The guest sees no difference.

**What you gain:** you can leave out internal variables. The check also has no limit on the length of a trace, while a regular `check` stops at 10 states unless you give another number.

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
- The traces are short and all variables are visible: use `check { A implies B }`.
- You only need to know which guest has which room: use a relation, `booked: Guest -> Room`.

[More examples and all rules](details.md)
