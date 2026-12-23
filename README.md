# Alloy (Buffadoo)

Write, run and visualize [Alloy 6](https://alloytools.org/) models in VS Code. The extension includes the analyzer, a C++ version of Alloy, so you do not need Java. It is **much** faster than the Java version. In addition to the standard Alloy 6 language, this plugin adds refinement, machine closure and value signatures.

Alloy was designed by [Daniel Jackson](https://people.csail.mit.edu/dnj/) and his students at MIT, and is now maintained by the Alloy community. To learn the language, start with the [official documentation of Alloy](https://alloytools.org/documentation.html) or with Jackson's book [Software Abstractions](https://alloytools.org/book.html).

![Running a model: a guest checks in and checks out, and then a counterexample in which a guest checks in to two rooms](https://raw.githubusercontent.com/buffadoo/alloy-buffadoo/main/images/run.gif)

## What is Alloy?

Alloy is a language to describe a design in a precise way, and a tool that searches the design for mistakes. You use it for formal data modelling and as a formal method.

**Formal data modelling.** A data model says which things there are and how they are related, as in a class diagram of UML. In Alloy, you also write down the rules for the data, and how the data can change. Alloy is based on the sets and relations of the language Z, and Jackson chose the parts of Z that are needed for [object models](https://groups.csail.mit.edu/sdg/pubs/2002/alloy-journal.pdf). Because the meaning of each rule is exact, a tool can check whether the rules together do what you want.

**Lightweight formal methods.** With formal methods you use mathematics to find mistakes in a design before you build it, when they are still cheap to repair. A complete description with a proof is too expensive for most projects. Jackson and Jeannette Wing therefore proposed [lightweight formal methods](https://people.csail.mit.edu/dnj/publications/ieee96-roundtable.html): you describe only the part of the design with the largest risks, and a tool does the analysis. They call such an analysis "a benefit unique to formal approaches". A test tries only a few cases, but Alloy tries every case up to a given size.

### An example

This is a hotel in which guests check in and check out:

```alloy
sig Guest {}
sig Room { var guest: lone Guest }

pred checkIn[r: Room, g: Guest] {
  no r.guest
  guest' = guest + r->g
}
pred checkOut[r: Room] {
  some r.guest
  guest' = guest - r->Guest
}
fact {
  no guest
  always (guest' = guest
    or some r: Room | checkOut[r]
    or some g: Guest | checkIn[r, g])
}

run aRoomBecomesFree {
  eventually some r: Room | checkOut[r]
}
check oneRoomPerGuest {
  always all g: Guest | lone guest.g
}
```

You ask Alloy two kinds of questions:

- With `run`, you ask for an example. Here, Alloy shows a guest who checks in and checks out.
- With `check`, you ask whether something is always true. Here, Alloy finds a counterexample: a guest checks in to two rooms. You then decide whether that is a mistake in the design, or whether guests can have two rooms.

Alloy tries all possibilities with a small number of guests and rooms, by default at most three of each, and at most ten steps. Most mistakes already show up in such a small example.

## What this extension adds to Alloy

A trace is a series of states, such as the hotel after each check-in and check-out. The extension has three checks that examine traces of any length. In general, you cannot write them as a `check` command.

### Check Refinement

You can develop a model in steps. You start with a coarse model and add details when you know more. *Check Refinement* checks that every trace of the detailed model is still an instance of a trace of the coarse model.

In a coarse model of the hotel, guests can only enter their own room. Later you add the key cards and the locks. If a guest can still enter with an old card after check-out, you see the trace in which this happens.

If you leave out the card, you see the coarse model again:

| Detailed model | Coarse model |
|---|---|
| Check in and receive a key card | Check in |
| Open the door with the card and enter the room | Enter the room |
| Leave the room | Leave the room |
| Check out, after which the card no longer works | Check out |

![Check Refinement for two detailed models: the first has no counterexample, and in the trace of the second a guest enters the room after check-out](https://raw.githubusercontent.com/buffadoo/alloy-buffadoo/main/images/refinement.gif)

### Check Reachability

*Check Reachability* checks that something can always happen again. For example, a room can always become free again, whatever happened before.

### Check Machine Closure

You often add an assumption to a model, such as "no guest stays forever". *Check Machine Closure* checks that the assumption does not leave out more traces than you want.

### Value sigs

With a value sig you can use a set or a tuple as an atom. A sig that you declare with `value` has exactly one atom for each value of its fields. Here, `Group[alice + bob]` is the group of the guests Alice and Bob:

```alloy
value sig Group { guests: some Guest }
```

[Examples of the checks and value sigs](https://github.com/buffadoo/alloy-buffadoo/blob/main/docs/checks.md), and [how to run them](https://github.com/buffadoo/alloy-buffadoo/blob/main/docs/details.md). Java Alloy does not have these checks, and cannot open a model with a value sig.

## Run a model and look at its instances

![A model, and beside it the results of its commands and a trace in the visualizer](https://raw.githubusercontent.com/buffadoo/alloy-buffadoo/main/images/overview.png)

**Run commands.** Each `run` and `check` has a link above it. The results are in a window beside the model, with a card for each command. Click a card to see its instance or counterexample. <kbd>←</kbd> and <kbd>→</kbd> choose between the column with the cards and the column with the steps of a trace. <kbd>↑</kbd> and <kbd>↓</kbd> go to the previous and the next card or step in that column, which has a blue border. *Move Results to a New Window* gives the results a window of their own.

**Look at instances.** The visualizer shows an instance as a graph, a table, a tree or text. For a trace, it lists the steps with the name of their predicate. The table and the text show in yellow what a step changes. You can give the first state and the steps a text with comments such as `// step 1: The lamp is off.`

- *Only what changed* shows or hides the rows of the table that a step does not change.
- *Copy* copies the command, its result, all states, and the graphs of the shown step. *Copy image* copies only the image. *Copy run*, above the cards, copies all commands of a run with all steps of their instances, as text.
- You can change the theme, project over a sig, use the evaluator, and export to PNG, PDF, Dot and XML.

**Follow a trace in the model.** When you click a step, the editor highlights the predicate of that step, such as `checkIn`. The values at that step are shown after each line, such as `r = Room1`. Double-click the step to move the cursor to the predicate.

![Going through the steps of a trace: the editor highlights the predicates checkIn and checkOut, with the values after each line](https://raw.githubusercontent.com/buffadoo/alloy-buffadoo/main/images/steps.gif)

**Filter the graph.** Right-click a box or an arrow to hide what you do not need:

| Right-click | Choices |
|---|---|
| A box | Show only this atom and the atoms that arrows connect to it, hide the atom, or hide all atoms of its sig. |
| An arrow | Hide the arrows of its relation, or show only those arrows. |

![A graph with filters, and the menu of a box](https://raw.githubusercontent.com/buffadoo/alloy-buffadoo/main/images/filters.png)

A line above the graph names the filters. Click one to remove it, or choose *Show everything*. The filters stay when you go to another step or instance. They apply only to the graph of the modern theme.

**Edit models.** You get errors while you type, colours, definitions, references, renaming over files, and an outline. In a Markdown file with a header between two lines `---`, Alloy reads the code blocks that start with ```` ```alloy ````.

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

Alloy was designed by [Daniel Jackson](https://people.csail.mit.edu/dnj/) and his students at MIT, and is developed by the [Alloy community](https://alloytools.org/). The checks of all traces use the tools of [mCRL2](https://www.mcrl2.org/). This extension began as a version of the [Alloy extension of Arash Sahebolamri](https://github.com/s-arash/VSCodeAlloyExtension) and was written anew in version 0.2.0.
