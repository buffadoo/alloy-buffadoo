# How to run the checks, and more examples

[checks.md](checks.md) explains what each feature is for. This page describes how you run the examples yourself, and what you need to know when you use the features in your own model.

## Start a check

Open the model and choose the check in the Command Palette. You then choose the predicates and give a scope, in the same way as after `for` in a command. You get an answer for that scope only.

You can only choose predicates without parameters, and the facts of the model are always included.

## Check Refinement

Open [roomKeys.als](../examples/roomKeys.als) and start *Check Refinement*. Choose `LocksWithConnection` as the detailed predicate and `RoomOccupancy` as the coarse one. Hide all variables except `Room.assignedTo` and `Room.inside`, because the coarse model is not about cards and keys. Keep the first choice for what to compare, and give the scope `2 but 1 Room, 3 Key`. There is no counterexample.

Do the same with `LocksWithoutConnection`, and you get the counterexample with the old card.

A detailed model often has extra steps that change only hidden variables. With the first choice for what to compare, you leave out those steps. With *Each state*, you compare the two traces state by state.

You can also hide a variable of the coarse model. In [hotel.als](../examples/hotel.als), a guest reserves a room at booking and gets that room at arrival. In the detailed model, the hotel chooses the room only when the guest arrives. The guest does not notice the difference, so `RoomSelectedAtArrival` refines `RoomSelectedAtBooking` when you hide `Guest.reservedRoom`. When the guest can get another room later, as in `RoomCanChange`, there is a counterexample. Use the scope `exactly 2 Room`.

A coarse model can also require that something happens. In [lock.als](../examples/lock.als), processes wait in a queue for a lock. In the coarse model `LockUse`, a process takes the lock and releases it before another process takes it. `QueueUse` refines this model. In `LockWithLiveness`, each process must also release the lock at some time. `FairQueue` refines that model, but `QueueUse` does not, because a process can keep the lock forever. Hide `Queue.firstRequest`, `Queue.secondRequest` and `stoppedProcess`, and use the scope `2`.

In regular Alloy, you can write `check { LocksWithoutConnection implies RoomOccupancy }`, and get the same counterexample. When the hidden variable is in the coarse model, as in the example with the reserved room, a `check` has a counterexample although the detailed model refines the coarse one.

## Check Reachability

Open [room.als](../examples/room.als), and choose `RoomIsFree` as the predicate to reach. Then choose the traces of `HotelWithRepair`. There is no counterexample. With `HotelWithoutRepair`, you get the counterexample in which a guest damages the room. You can leave the scope empty.

You cannot use `'` or `after` in the predicate to reach, because it is about one state. You also cannot use traces with liveness or fairness.

In regular Alloy, `check { HotelWithRepair implies always eventually RoomIsFree }` has a counterexample, although the staff repairs the room: a guest never checks out.

## Check Machine Closure

Open [room.als](../examples/room.als), choose the assumption `NoGuestStaysForever`, and then the traces of `HotelWithoutRepair`. There is no counterexample. With `RoomIsAlwaysFreeAgain`, you get the counterexample in which a guest damages the room. You can leave the scope empty.

You can use liveness and fairness in the assumption, but not in the traces.

In regular Alloy, `check { HotelWithoutRepair and RoomIsAlwaysFreeAgain implies DamagedRoomIsRepaired }` finds no counterexample, although nobody repairs the room. You do not see that the assumption is the reason.

## Value sigs

A value sig can have more than one field. In [reservations.als](../examples/reservations.als), a guest books a room for a night. A reservation is the combination of the three:

```alloy
value sig Reservation { guest: one Guest, room: one Room, night: one Night }
```

You write `Reservation[alice, room, night]`, with one argument for each field and in the same order. When no field has a set, as here, you can often use a relation such as `booked: Guest -> Room -> Night` instead.

You can use sets, relations and other value sigs in the fields, but not a sig that changes. You cannot declare a value sig as `var`, `one` or `abstract`, let it extend another sig, or give it a fact of its own.

You do not need to give a scope for a value sig with at most 64 values. With more values, it gets the default scope of the command, and when the command has none, you must give one. An exact scope for the sigs in the fields is then much faster.

When you give a scope that is too small, some values are missing and you get a warning. Steps and counterexamples can then be missing too.

To leave out the empty group, write `some Guest` as the type of the field. Do not write a fact for this, because the model then has no instances.

In [groupsInRegularAlloy.als](../examples/groupsInRegularAlloy.als), you see the same groups in regular Alloy. You write three facts, and calculate the number of groups for the scope. When you make the scope too small, there are no instances and you get no warning.

## Possible steps

The formula after `enabled` is about the current state and the next one. You can use `'` and `after` in it, but not `always`, `eventually`, `until` or `releases`. It can also look back, with `once`, `before`, `historically`, `since` and `triggered`. Another `enabled` in it is about another possible step from the current state.

The next state must follow the declarations of the sigs and fields. When a field is `lone`, a step that gives it two values is not possible. The facts of the model do not count. A field that the formula does not mention can have any value in the next state.

You cannot use `enabled` in the evaluator. When a model has another thing with the name `enabled`, the word is that name in the whole file.

## Fair steps

`fair step` means: if the step stays possible from some state on, it is taken again and again. You use it for one step, or for each atom: `all p: Process | fair takeLock[p]`.

A step in which nothing changes does not count. What counts is a change of the `var` sigs and fields of the same file and of the modules that it opens.

Write the step on the same line as `fair`. The rules for the formula after `enabled` also apply to the formula after `fair`.

`fair` is weak fairness. A step is strongly fair when it is taken again and again if it is possible again and again. You can write that with `enabled`:

```alloy
let strongFair[step] { (always eventually enabled step) implies always eventually step }
```

In [lock.als](../examples/lock.als), you can then write `QueueUse and fair releaseLock` instead of `FairQueue`. You no longer need to write the condition for `releaseLock` yourself.

You cannot use `fair` in the evaluator. When a model has another thing with the name `fair`, the word is that name in the whole file.

## Within a number of steps

`within 2 F` means the same as `F or after (F or after F)`. The number is written as digits, from 0 to 1000, on the same line as `within`. It can be larger than the number of steps in the scope.

The formula ends where it would end after `after`: in `within 2 F and G`, `G` is not a part of it. Write `within 2 (F and G)` to include it.

When a model has another thing with the name `within`, the word is that name in the whole file.

## What stays the same

You write `frame auto` after the name and the parameters of a predicate that describes a step. To let something change that has no prime, write it after `except`, with commas between them: `frame auto except Room.temperature, Used`. A predicate without `frame auto` keeps its meaning.

| You write | What can change |
|---|---|
| `p.state' = Busy` | The state of `p` |
| `all q: s \| q.state' = Idle` | The state of the atoms in `s` |
| `state' = state ++ p->Busy` | The state of all atoms |
| `Open' = Open - f` | The atoms of the sig `Open` |
| `pred noChange frame auto {}` | Nothing |

- A prime in a predicate or function that the step uses also counts. A prime after `enabled` does not count.
- What you write after `except` can change, but need not change. `except p.state` is about the atoms of the current state.
- `frame auto` is about the `var` sigs and fields of the same file and of the modules that it opens.
- When an atom leaves a sig, its fields must also be able to change. For example, write `frame auto except f.content` when the step removes the file `f`.
- The predicate is about one step, so each prime in it is about that step. You cannot use `after`, `fair` or two primes in it, and you cannot use a prime inside `always`, `eventually`, `within`, `until` and `releases`, or inside an operator about earlier states. Without a prime you can use them: `p.state' = Busy and within 2 no p.state`. They do not add anything that can change.

When you point at `frame auto` or at the name of the predicate in the editor, you see what the step can change, such as *Can change: Room.heater, Room.temperature*.

You get a warning when a field has a prime in only one part of an `or` or `implies`, because it can get any value in the other part. Write the value in both parts, or make two steps. If the field can have any value there, write it after `except`.

## Numbers that are not in the scope

A scope also has a smallest and a largest number. With the default scope, the numbers are -8 to 7. A calculation such as 7 + 1 then has no correct result, and this can change the answer. For example, three items with a price of 3 cost 9 together. In the default scope, a check that the total is at most 7 finds no counterexample.

Alloy then says: *This answer can depend on a calculation whose result is not one of the numbers -8 to 7. A larger scope, such as 6 Int, may give another answer.* You choose the larger scope in the command, as in `check TotalAtMost7 for 3 but 6 Int`.

- `run` and `check` give the same answers as regular Alloy, which does not have this message. The message is about the first instance or counterexample, not about the next ones that you ask for.
- The trace checks leave out the traces with such a calculation, and say so.
- A division by 0 also has no result in the scope. A larger scope does not help then.

## TLA+ models

A TLA+ model has two files with the same name. The module, such as [Lamp.tla](../examples/Lamp.tla), describes the design. The configuration file, such as [Lamp.cfg](../examples/Lamp.cfg), names the specification, the values of the constants and the formulas to check. It is the file that the TLC model checker also uses. When there is no configuration file with the name of the module, you choose one in the same folder. In a folder of the TLA+ Toolbox, the extension uses `MC.tla` and `MC.cfg` when `MC.tla` extends the module. You can also start the commands in the configuration file.

Open the module and click *Check* above its first line. The window shows a card for each formula in the configuration file, and one for a state without a next state (`Deadlock`). The check stops at the first counterexample, so the cards of the other formulas can then say *Not finished*.

Click the card of a counterexample to see its trace. Each step has a card with the name of the action and the variables that it changes. The graph shows the variables in one box with the name of the module. When a variable is a function from the elements of a constant, such as a set of processes, each element has its own box with its value. A set shows its elements without braces, so a set with one element looks the same as that element. The text of the states, on the card, has the braces.

When there is no counterexample, the card *What the model can do* opens an example in the same way. *Check Model* shows a shortest path to a state that is farthest from the first states. *Simulate Model* shows one of its random traces.

In the evaluator, you type a TLA+ expression and see its value in the shown state. The expression can use the names of the module and the model values of the configuration file. In the example, `IsOff` tells whether the lamp is off. `x'` is the value of the variable `x` in the next state. You cannot use temporal formulas, such as `<>IsOff`, in the evaluator.

The window also shows the text that the model writes with `Print` and `PrintT`. To see the value of an expression, you can check a module without variables, with a specification such as `Spec == PrintT(1 + 1) /\ [][FALSE]_TRUE`.

You cannot ask for another trace of a TLA+ model.

For *Check Reachability*, you choose a definition of the module. In the example, choose `IsOff`. You get a counterexample of two states: the lamp breaks, and then it cannot be off again.

*Simulate Model* makes 10000 random traces of at most 100 states. When it finds no counterexample, there can still be one in another trace.

The model can have infinitely many states, for example when it counts without an end. A search of such a model does not end by itself, but it stops when it finds a counterexample. The properties about behaviours, such as `<>IsOn`, are therefore also checked during the search, for all states that were examined up to then.

A property can hide variables with `\EE`, for example to compare a model with a more detailed one. You can combine such formulas with `/\`, `\/`, `=>`, `~`, `IF`, `\A` and `\E`, and use `\EE` inside another `\EE`. The same is possible with `\AA`, and inside `CASE`. `\EE` and `\AA` can also be inside `[]`, `<>` and `~>`. The hidden variable then gets new values from each state: `[] \EE h : F` says that `F` is true from every state on for some values of `h`. They can also be inside each other in this way, as in `\EE h : F /\ [] \EE k : G`. `\EE` can also be inside `F -+-> G`; `\AA` and `~\EE` cannot. The formula must give the hidden variable its values, as in `\AA h : (h = 0 /\ [][h' = 1 - h]_h) => F`. *Check Reachability* and *Check Machine Closure* also work for a specification with `\EE`, and their counterexamples leave out the hidden variables.

A module can extend the standard modules and most of the TLA+ Community Modules without a copy of them in the folder.

`VIEW` in the configuration file names an expression over a state. TLC keeps one state for each value of it, which makes the search smaller and can hide a counterexample that another value would show. Vet uses the view only to find a counterexample faster. When it finds none with the view, it explores all states again without the view and reports that count, so that it does not miss a counterexample.

### Modules that run programs or use files
> **Warning:** Checking or simulating a TLA+ model can run external programs and read or write files on your computer. Only run a model that you trust.

These operators of the standard modules have side effects when the model evaluates them:

| Module | Operators | Effect |
|---|---|---|
| `IOUtils` | `IOExec`, `IOEnvExec`, `IOExecTemplate`, `IOEnvExecTemplate` | Run an external program and wait until it ends. |
| `IOUtils` | `Serialize`, `IOSerialize` | Write a file. |
| `IOUtils` | `Deserialize`, `IODeserialize` | Read a file. |
| `IOUtils` | `IOEnv` | Read the environment variables. |
| `Json` | `JsonSerialize`, `ndJsonSerialize` | Write a file. |
| `Json` | `JsonDeserialize`, `ndJsonDeserialize` | Read a file. |
| `CSV` | `CSVWrite`, `CSVWriteRecord` | Append to a file. |
| `CSV` | `CSVRead`, `CSVRecords` | Read a file. |
| `SVG` | `SVGSerialize` | Write an SVG file through `IOUtils!Serialize`. |

The bundled community modules `SVG` and `ShiViz` import `IOUtils` and `Json`, respectively. For example, `IOExec(<<"echo", "hello">>).stdout` is the text `hello` with the end of the line, `JsonDeserialize("books.json")` is the value in the file `books.json`, and `CSVWrite("%1$s", <<x>>, "log.csv")` adds a line with the value of `x`. A file name without a folder is a file in the folder of the module. The fields of a record are written in the order of their names in JSON files, while TLC can write them in another order. `IOSerialize` and `IODeserialize` use the file format of TLC, so that both can read the files of the other. That format has no names of model values, so a value with a model value in it cannot be written.

*Check Model*, *Simulate Model*, *Check Reachability* and *Check Machine Closure* evaluate the model expressions in every explored state or step. An operator with a side effect can therefore run many times during one check, and a program call waits for the program to end each time. A check of such a model can change your files or run programs, so look at the module first when you did not write it. Opening a module never runs a program. With `--trace`, and when the editor shows or re-evaluates the steps of a counterexample, the steps are evaluated again, so a program call in a step can run again. File-writing operators are skipped during that re-evaluation, but program calls and file reads can still run. The evaluator in the visualizer also evaluates expressions in the module, so it can call these operators too.

### Confirmation before a TLA+ check

Before *Check Model*, *Simulate Model*, *Check Reachability* or *Check Machine Closure*, the extension scans the checked module and the local modules it imports for `EXTENDS` and `INSTANCE`. When they reach `IOUtils`, `Json` or `CSV` (directly or through another module, including the bundled `SVG` and `ShiViz`), the extension shows a modal warning with the checked module file and the names of these modules. Choose *Run* to continue. *Cancel* or closing the dialog does not run the check. Models that do not import these modules run without a dialog.

The setting `vet.tlaConfirmSideEffects` has default `true`. When it is `false`, the modal confirmation is skipped in a trusted workspace. The setting has machine scope, so a workspace cannot turn it off.

In an untrusted VS Code workspace (Restricted Mode), the extension does not run a TLA+ model that imports these modules, even when `vet.tlaConfirmSideEffects` is `false`; it shows a warning instead. Models without side-effecting imports still run. The extension declares limited support in untrusted workspaces for this reason.

The scan is static and conservative. It checks module imports, not which operators the model calls, so a model that imports `Json` only for `ToJsonObject`, or `SVG` without `SVGSerialize`, is still confirmed. Local modules are read from the folder of the checked module. A local file with the name of a bundled module replaces the bundled module, as in the program. A standard module name always means the standard module. Missing or unreadable modules are ignored by the scan.

The confirmation only applies to the four check commands. Showing a trace or using the evaluator can still evaluate expressions and run programs from the model, so do not open traces or use the evaluator for models that you do not trust.

These parts of TLA+ are not supported:

- Proofs are read, but not checked.
- PlusCal algorithms are not translated. A module with a translation in it can be checked.
- The module `Apalache` is not there.

When you also use the TLA+ extension of the TLA+ Foundation, both extensions show the outline and the definitions of a module.

### Examples of hidden variables

The module [Light.tla](../examples/Light.tla) describes a light that is on or off. `Changes(n)` says that the hidden variable `n` starts at 0 and counts the changes of the light. After three changes, `n` stays 3. The module has two specifications:

- `KeepsChanging`: the light changes again and again.
- `MayStop`: the light can also stop changing, and the lamp can break.

To check one of the formulas below, write its name after `PROPERTY` in [Light.cfg](../examples/Light.cfg), and the name of the specification after `SPECIFICATION`.

`\EE` and `\AA` can be inside each other:

- `CatchesUp` is `\EE n : Changes(n) /\ [] \EE m : Changes(m) /\ <>(m = n)`. The variable `n` counts from the start. At every moment, a new count `m` starts at 0, and it becomes equal to `n` at some later moment. Vet finds no counterexample for `KeepsChanging`, because both counts reach three. For `MayStop`, Vet finds a counterexample: the light changes once and then stops. Then `n` stays 1, and a count that starts after the change stays 0.
- `StopsLater` is `\AA n : Changes(n) => <> \EE m : Changes(m) /\ [](m < 3)`. At some moment, at most two changes are still to come, so the light stops changing at some time. Vet finds a counterexample for both specifications: the light keeps changing.
- `NoThreeChanges` is `\EE n : Changes(n) /\ ~\EE m : Changes(m) /\ <>(m = 3)`. The light never reaches three changes. Vet finds a counterexample for both specifications: the light changes three times.

In the last two formulas, `n` adds nothing to the meaning. It only shows that one hidden variable can be inside another.

`F -+-> G` says that `G` stays true for at least one state longer than `F`, and that `G` always stays true when `F` does. Both can have hidden variables:

- `OneChangeMore` is `AtMostOne -+-> AtMostTwo`. As long as there was at most one change, there are at most two changes one state later. Vet finds no counterexample, because a step changes the light at most once.
- `NoChangeMore` is `AtMostOne -+-> AtMostOne`. As long as there was at most one change, there is still at most one change one state later. Vet finds a counterexample for both specifications: the light goes on and then off. After the first step there was one change, and one state later there are two.

## Define containment

Relations are considered to be associations by default. In the view *Sequence*, a thing with values has its own card, and its relations are values on the card. The keyword 'contains' shows a related atom within the parent card.

Containments are defined in a `.view` file beside the model, such as `Hotel.view` for `Hotel.als`. *Create View File* derives this file from the model and opens it. An existing file is opened and not changed.

Dragging a card also changes the file, and creates it when there is none:

- On a card that can contain it, the line for the two sigs becomes active, such as `Room contains Lock`. Lines that contradict it become comments. When several relations connect the sigs, a menu has the possible lines.
- Out of its parent card, the line becomes a comment.

A containment applies to all atoms of a sig. While a card is dragged, the cards that move with it have a dashed outline, and the cards that can contain it have a solid one. The file is saved after the change. *Undo* in the editor of the file restores the old text.

```
// Containment view of Hotel.als
//
// Relations are considered to be associations by default.
// The keyword 'contains' shows a related atom within the parent card.
// Comment out what does not apply.

Hotel contains Room

// Room contains Guest
```

The lines are grouped per sig, in the order of the model. A relation that can change is a comment. In TLA+, all relations can change, so all lines are comments.

The picture is updated when the file is saved. The steps and arrows do not depend on the file.

For an Alloy model, the view *Graph* shows the same containments. The theme has no setting for them.

The syntax is `<whole> contains <part>`. Both are:

- in Alloy, a sig or an atom;
- in TLA+, a set that is a constant or a definition, an element or a value.

A card can only be dragged to another card. A TLA+ value without a card, such as `"west"`, needs a line in the file.

The direction of the field in the model does not matter: `Room contains Lock` also applies to the field `installedIn` of `Lock`. A relation that cannot change has priority over one that can. When several relations remain, add the name of the field:

```
Room contains Guest (inside)
```

A TLA+ value can be a whole. For a variable `place` with the values `"west"` and `"ferry"`:

```
west contains Cars
ferry contains Cars
```

With a definition `Places` of the set of values, one line is sufficient: `Places contains Cars`.

Invalid lines are ignored and have a warning in the editor.

## When there is no answer

| Message | What to do |
|---|---|
| `The traces have liveness or fairness, which is not covered.` | Choose traces without fairness, such as `QueueUse` instead of `FairQueue`. |
| `The predicate to reach has ' or after, which is not covered.` | Choose a predicate about one state. |
| `The formula after "enabled" or "fair" has too many possible next states to translate it.` | Use a smaller scope or a simpler formula. |
| `… because … has no trace in this scope.` | There was nothing to check. Do a `run` of the predicate first, and correct the model or the scope. |

When a check takes too long, stop it and try a smaller scope.
