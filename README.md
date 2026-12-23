# Alloy (Buffadoo)

Write, run and visualize [Alloy 6](https://alloytools.org/) models in VS Code. The extension includes the analyzer, a C++ version of Alloy, so you do not need Java.

![A model, and beside it the results of its commands and a trace in the visualizer](https://raw.githubusercontent.com/buffadoo/alloy-buffadoo/main/images/overview.png)

## What you can do

**Run commands.** Each `run` and `check` has a link above it. A window beside the model has a card for each command with its outcome and its time at the left. Click a card to see its instance or counterexample at the right. <kbd>↑</kbd> and <kbd>↓</kbd> go to the previous and the next instance, and <kbd>←</kbd> and <kbd>→</kbd> to the previous and the next step of a trace. *Move Results to a New Window*, also a button above the results, gives the results a window of their own.

**Check all traces.** Three commands check traces of any length with the mCRL2 tools, which are in the extension. They ask for predicates of the model that have no parameters. The examples are about a [lock](https://github.com/buffadoo/alloy-buffadoo/blob/main/examples/lock.als) that at most one process has.

| Command | Question | Example |
|---|---|---|
| *Check Refinement* | Is every trace of one predicate also a trace of another, when the variables that you hide are left out? | Every trace of the design of the lock is a trace of its specification. |
| *Check Reachability* | Can a predicate still become true from every state of every trace? | The lock can become free from every state, but not in a design in which the process with the lock can stop. |
| *Check Machine Closure* | Can every start of a trace still go on to a trace that satisfies a fairness predicate? | Weak fairness of the step that releases the lock is machine-closed, also when the process with the lock can stop. |

**What you gain.** A regular `check` examines traces of at most 10 states, or of the number that you give, and cannot hide a variable. Regular Alloy has no formula for reachability and machine closure.

**[Read the explanation with examples](https://github.com/buffadoo/alloy-buffadoo/blob/main/docs/checks.md)** of these checks and of value sigs, with the solution in regular Alloy beside each of them.

The card shows the answer, and the states of a counterexample when there is one. The answer is for the scope that you give, and the facts of the model always apply. *Check Refinement* also compares predicates with fairness and liveness, such as `always eventually idle`; a counterexample then says from which state the trace repeats. For *Check Reachability* and *Check Machine Closure*, facts and predicates that need liveness give no verdict, except for the fairness predicate itself. The predicate to reach is about one state, so it has no primes.

**Use values in a model.** A sig that you declare with `value` has one atom for each value of its fields:

```alloy
value sig Reservation { guest: one Guest, room: one Room, night: one Night }
var sig booked in Reservation {}
pred book [g: Guest, r: Room, n: Night] { booked' = booked + Reservation[g, r, n] }
```

There is one reservation for each guest, room and night, and `Reservation[g, r, n]` is the reservation of guest `g` for room `r` in night `n`. Give one argument for each field, in their order. The fields can have sets, relations and other value sigs, but not a sig that changes.

In regular Alloy, a relation is enough when each field has one atom. For a field with a set you need three facts and must calculate the scope, and a scope that is too small gives no instance and no warning.

Without a scope of its own, a value sig gets an atom for each value when that takes at most 64 atoms. With fewer atoms than values you get a warning, and a formula that uses a missing value is false, so steps and counterexamples can be missing.

Every value must exist when there is room for all of them, so a fact that forbids some values leaves no instances.

Give the sigs in the fields an exact scope, as in `for exactly 6 Guest`, when you want many values: that is much faster. Java Alloy cannot open a model with a value sig. The [explanation](https://github.com/buffadoo/alloy-buffadoo/blob/main/docs/checks.md#value-sigs) has a complete example.

**Look at instances.** The visualizer shows an instance as a graph, a table, a tree or text. For a trace it lists the steps, names each step after the predicate that holds for it, and shows what the step changes. Comments such as `// step 1: The lamp is off.` and `// step 2: The user turns the lamp on.` give the first state and the steps a text. At the end you see which values were set and never changed again. The views *Table* and *Text* show what a step changed in yellow. The table has only the rows that the step changes, with the old values before it and the new ones after it; the button *Only what changed* shows all rows again. *Copy*, or Ctrl+C (Cmd+C on macOS) when no text is selected, copies the command and its result, all states of the instance and the graphs of the shown step. The graphs are images, text in the language of Mermaid, and image files of which the copy has the names. Use *Copy image* for a program that does not take images together with text. You can change the theme, project over a sig, use the evaluator, and export to PNG, PDF, Dot and XML.

**Filter the graph.** Right-click a box or an arrow to hide what you do not need:

| Right-click | Choices |
|---|---|
| A box | Show only this atom and the atoms that arrows connect to it, hide the atom, or hide all atoms of its sig. |
| An arrow | Hide the arrows of its relation, or show only those arrows. |

![A graph with filters, and the menu of a box](https://raw.githubusercontent.com/buffadoo/alloy-buffadoo/main/images/filters.png)

A line above the graph names the filters. Click one to remove it, or choose *Show everything*. The filters stay when you go to another step or another instance. They are for the graph of the modern theme: the table, the tree, the text and the exported files always have the whole instance. Two sigs with a field of the same name share the filter for its arrows.

**Edit models.** You get errors while you type, colours for the Alloy 6 keywords, definitions, references, renaming over files, and an outline. A Markdown file works too when its first line is `---`, the start of a header that ends with a second line `---`. Alloy then reads the code blocks that start with ```` ```alloy ````.

## Commands and keys

Press <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>A</kbd>, and then the second key.

| Command | Second key |
|---|---|
| Alloy: Run Command at Cursor | <kbd>R</kbd> |
| Alloy: Run All Commands | <kbd>A</kbd> |
| Alloy: Choose a Command to Run | <kbd>C</kbd> |
| Alloy: Run Latest Command Again | <kbd>L</kbd> |
| Alloy: Stop the Run | <kbd>S</kbd> |
| Alloy: Check Refinement | <kbd>F</kbd> |
| Alloy: Check Reachability | <kbd>H</kbd> |
| Alloy: Check Machine Closure | <kbd>O</kbd> |
| Alloy: Open Latest Instance | <kbd>I</kbd> |
| Alloy: Show Results | <kbd>W</kbd> |
| Alloy: Move Results to a New Window | |
| Alloy: Show Metamodel | <kbd>M</kbd> |
| Alloy: Show Parse Tree | <kbd>T</kbd> |
| Alloy: Open Java Alloy | |

The extension saves changed models before it runs a command.

## Settings

| Setting | Meaning |
|---|---|
| `alloy.runLinkPlace` | Show the run links above the commands or on the words `run` and `check`. |
| `alloy.modernTheme` | Show the visualizer in the colours of VS Code, or as in Java Alloy. |
| `alloy.languageServerPath` | Use another `alloy` program than the one in the extension. |
| `alloy.javaAlloyJar` | The jar of Java Alloy, for *Open Java Alloy* and for comparing the two versions. |
| `alloy.useJavaLanguageServer` | Run the language server of that jar. |

## Requirements

A Mac with a processor of Apple and macOS 14 or later.

## Other Alloy extensions

Turn off other extensions for Alloy, because they give the same files a second language server or other colours.

## Credits

Alloy is made by the [Alloy community](https://alloytools.org/). The checks of all traces use the tools of [mCRL2](https://www.mcrl2.org/). This extension began as a version of the [Alloy extension of Arash Sahebolamri](https://github.com/s-arash/VSCodeAlloyExtension) and was written anew in version 0.2.0.
