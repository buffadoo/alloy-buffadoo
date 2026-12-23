# Alloy (Buffadoo)

Write, run and visualize [Alloy 6](https://alloytools.org/) models in VS Code. The extension includes the analyzer, a C++ version of Alloy, so you do not need Java.

![A model, and beside it the results of its commands and a trace in the visualizer](https://raw.githubusercontent.com/buffadoo/alloy-buffadoo/main/images/overview.png)

## What you can do

**Run commands.** Each `run` and `check` has a link above it. The results are in a window beside the model, with a card for each command. Click a card to see its instance or counterexample. <kbd>↑</kbd> and <kbd>↓</kbd> go to the previous and the next instance, and <kbd>←</kbd> and <kbd>→</kbd> to the previous and the next step of a trace. *Move Results to a New Window* gives the results a window of their own.

**Check all traces.** Three commands examine traces of any length:

| Command | What it checks |
|---|---|
| *Check Refinement* | Every trace of a detailed model is an instance of a trace of a coarse model. |
| *Check Reachability* | Something can always happen again, such as a room that becomes free. |
| *Check Machine Closure* | An assumption does not leave out more traces than you want. |

**Use a set or a tuple as an atom.** A sig that you declare with `value` has exactly one atom for each value of its fields. Here, `Group[alice + bob]` is the group of the guests Alice and Bob:

```alloy
value sig Group { guests: some Guest }
```

Java Alloy cannot open a model with a value sig.

[Examples of the checks and value sigs](https://github.com/buffadoo/alloy-buffadoo/blob/main/docs/checks.md), and [how to run them](https://github.com/buffadoo/alloy-buffadoo/blob/main/docs/details.md).

**Look at instances.** The visualizer shows an instance as a graph, a table, a tree or text. For a trace, it lists the steps with the name of their predicate. The table and the text show in yellow what a step changes. You can give the first state and the steps a text with comments such as `// step 1: The lamp is off.`

- *Only what changed* shows or hides the rows of the table that a step does not change.
- *Copy* copies the command, its result, all states, and the graphs of the shown step. *Copy image* copies only the image.
- You can change the theme, project over a sig, use the evaluator, and export to PNG, PDF, Dot and XML.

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

Alloy is made by the [Alloy community](https://alloytools.org/). The checks of all traces use the tools of [mCRL2](https://www.mcrl2.org/). This extension began as a version of the [Alloy extension of Arash Sahebolamri](https://github.com/s-arash/VSCodeAlloyExtension) and was written anew in version 0.2.0.
