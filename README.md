# Alloy (Buffadoo)

Write, run and visualize [Alloy 6](https://alloytools.org/) models in VS Code. The extension includes the analyzer, a C++ version of Alloy, so you do not need Java.

![A model with the results of its commands and a trace in the visualizer](https://raw.githubusercontent.com/buffadoo/alloy-buffadoo/main/images/overview.png)

## What you can do

**Run commands.** Each `run` and `check` has a link above it. The view *Alloy* at the bottom shows a card for each command with its outcome, its time and a button that opens the instance or counterexample.

**Look at instances.** The visualizer shows an instance as a graph, a table, a tree or text. For a trace it lists the steps, names each step after the predicate that holds for it, and shows what the step changes. Comments such as `// step 1: The lamp is off.` and `// step 2: The user turns the lamp on.` give the first state and the steps a text. At the end you see which values were set and never changed again. You can change the theme, project over a sig, use the evaluator, and export to PNG, PDF, Dot and XML.

**Edit models.** You get errors while you type, colours for the Alloy 6 keywords, definitions, references, renaming over files, and an outline. Alloy code blocks in Markdown files work too.

## Commands and keys

Press <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>A</kbd>, and then the second key.

| Command | Second key |
|---|---|
| Alloy: Run Command at Cursor | <kbd>R</kbd> |
| Alloy: Run All Commands | <kbd>A</kbd> |
| Alloy: Choose a Command to Run | <kbd>C</kbd> |
| Alloy: Run Latest Command Again | <kbd>L</kbd> |
| Alloy: Stop the Run | <kbd>S</kbd> |
| Alloy: Open Latest Instance | <kbd>I</kbd> |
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

Alloy is made by the [Alloy community](https://alloytools.org/). This extension began as a version of the [Alloy extension of Arash Sahebolamri](https://github.com/s-arash/VSCodeAlloyExtension) and was written anew in version 0.2.0.
