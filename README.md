# Vet: Alloy and TLA+

Vet is this extension and the program in it, which checks models in the languages Alloy and TLA+.

Write, run and visualize [Alloy 6](https://alloytools.org/) models in VS Code. The extension includes the analyzer, a C++ version of Alloy, so you do not need Java. It is **much** faster than the Java version. In addition to the standard Alloy 6 language, this plugin adds refinement, machine closure and value signatures.

Alloy was designed by [Daniel Jackson](https://people.csail.mit.edu/dnj/) and his students at MIT, and is now maintained by the Alloy community. To learn the language, start with the [official documentation of Alloy](https://alloytools.org/documentation.html) or with Jackson's book [Software Abstractions](https://alloytools.org/book.html).

![Running a model: a guest checks in and checks out, and then a counterexample in which a guest checks in to two rooms](https://raw.githubusercontent.com/buffadoo/vet/main/images/run.gif)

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
- With `check`, you ask whether something is always true. Here, Vet finds a counterexample: a guest checks in to two rooms. You then decide whether that is a mistake in the design, or whether guests can have two rooms.

Alloy tries all possibilities with a small number of guests and rooms, by default at most three of each, and at most ten steps. Most mistakes already show up in such a small example.

## What this extension adds to Alloy

**Check all traces.** Three commands examine traces of any length:

| Command | What it checks |
|---|---|
| *Check Refinement* | Every trace of a detailed model is an instance of a trace of a coarse model. |
| *Check Reachability* | Something can always happen again, such as a room that becomes free. |
| *Check Machine Closure* | An assumption does not leave out more traces than you want. |

![Check Refinement for two detailed models: the first has no counterexample, and in the trace of the second a guest enters the room after check-out](https://raw.githubusercontent.com/buffadoo/vet/main/images/refinement.gif)

**Use a set or a tuple as an atom.** A sig that you declare with `value` has exactly one atom for each value of its fields. Here, `Group[alice + bob]` is the group of the guests Alice and Bob:

```alloy
value sig Group { guests: some Guest }
```

Java Alloy cannot open a model with a value sig.

[Examples of the checks and value sigs](https://github.com/buffadoo/vet/blob/main/docs/checks.md), and [how to run them](https://github.com/buffadoo/vet/blob/main/docs/details.md).

## Run a model and look at its instances

![A model, and beside it the results of its commands and a trace in the visualizer](https://raw.githubusercontent.com/buffadoo/vet/main/images/overview.png)

**Run commands.** Each `run` and `check` has a link above it. The results are in a window beside the model, with a card for each command. Click a card to see its instance or counterexample. <kbd>←</kbd> and <kbd>→</kbd> choose between the column with the cards and the column with the steps of a trace. <kbd>↑</kbd> and <kbd>↓</kbd> go to the previous and the next card or step in that column, which has a blue border. *Move Results to a New Window* gives the results a window of their own.

**Look at instances.** The visualizer shows an instance as a graph, a table, a tree or text. For a trace, it lists the steps with the name of their predicate. The table and the text show in yellow what a step changes. You can give the steps of a predicate a text with a comment above it, such as `// step: The user turns the lamp on.`

- *Only what changed* shows or hides the rows of the table that a step does not change.
- *Copy* copies the command, its result, all states, and the graphs of the shown step. *Copy image* copies only the image. *Copy run*, above the cards, copies all commands of a run with all steps of their instances, as text.
- You can change the theme, project over a sig, use the evaluator, and export to PNG, PDF, Dot and XML.

**Follow a trace in the model.** When you click a step, the editor highlights the predicate of that step, such as `checkIn`. The values at that step are shown after each line, such as `r = Room1`. Double-click the step to move the cursor to the predicate.

![Going through the steps of a trace: the editor highlights the predicates checkIn and checkOut, with the values after each line](https://raw.githubusercontent.com/buffadoo/vet/main/images/steps.gif)

**Filter the graph.** Right-click a box or an arrow to hide what you do not need:

| Right-click | Choices |
|---|---|
| A box | Show only this atom and the atoms that arrows connect to it, hide the atom, or hide all atoms of its sig. |
| An arrow | Hide the arrows of its relation, or show only those arrows. |

![A graph with filters, and the menu of a box](https://raw.githubusercontent.com/buffadoo/vet/main/images/filters.png)

A line above the graph names the filters. Click one to remove it, or choose *Show everything*. The filters stay when you go to another step or instance. They apply only to the graph of the modern theme.

**Edit models.** You get errors while you type, colours, definitions, references, renaming over files, and an outline. In a Markdown file with a header between two lines `---`, Alloy reads the code blocks that start with ```` ```alloy ````.

## Check TLA+ models

Is something true in every state that a design can reach? [TLA+](https://lamport.azurewebsites.net/tla/tla.html) is another language for such questions, and this extension also checks its models, without Java. For example, [Lamp.tla](https://github.com/buffadoo/vet/blob/main/examples/Lamp.tla) describes a lamp with a button. *Check Model* finds no state in which the lamp is on before somebody pressed the button.

> **Warning: TLA+ models can run external programs and read or write files on your computer.** The standard module `IOUtils` runs programs (`IOExec`, `IOEnvExec`, `IOExecTemplate`, `IOEnvExecTemplate`), reads or writes files (`Serialize`, `Deserialize`, `IOSerialize`, `IODeserialize`), and reads environment variables (`IOEnv`). The standard modules `Json` and `CSV` read or write files. The bundled community modules `SVG` and `ShiViz` import `IOUtils` and `Json`. *Check Model*, *Simulate Model*, *Check Reachability* and *Check Machine Closure* evaluate the model, so these effects can happen during a check and can happen again for each state or step. With `--trace`, and when the editor shows or re-evaluates the steps of a counterexample, a program call in a step can run again. Only run models that you trust. The extension shows a modal confirmation naming the model file and the side-effecting modules before checking a model that imports them; the setting `vet.tlaConfirmSideEffects` (default on) turns this question off. In an untrusted VS Code workspace, such models are blocked. See [the detailed warning](https://github.com/buffadoo/alloy-buffadoo/blob/main/docs/details.md#modules-that-run-programs-or-use-files).

| Command | What it checks |
|---|---|
| *Check Model* | The formulas in the configuration file, in all states of the model. |
| *Simulate Model* | The same formulas, in random traces. Use it when the model has too many states. |
| *Check Reachability* | Something can always happen again. In the example, the lamp can break, and then it is never off again. |
| *Check Machine Closure* | The fairness in the specification does not leave out more traces than you want. |

You get errors while you type, colours, definitions, references and an outline. [How to check a TLA+ model, and what is not supported](https://github.com/buffadoo/vet/blob/main/docs/details.md#tla-models).

## Commands and keys

To find the commands, open a model and type `Alloy` or `TLA+` in the Command Palette. It shows the commands for the language of the open file, such as *Alloy: Run All Commands* and *TLA+: Check Model*.

For the keys, press <kbd>Ctrl</kbd>+<kbd>Alt</kbd>+<kbd>A</kbd>, and then the second key.

| Command | Language | Second key |
|---|---|---|
| Run Command at Cursor | Alloy | <kbd>R</kbd> |
| Run All Commands | Alloy | <kbd>A</kbd> |
| Choose a Command to Run | Alloy | <kbd>C</kbd> |
| Run Latest Command Again | Alloy | <kbd>L</kbd> |
| Check Refinement | Alloy | <kbd>F</kbd> |
| Show Metamodel | Alloy | <kbd>M</kbd> |
| Show Parse Tree | Alloy | <kbd>T</kbd> |
| Open Model in Java Alloy | Alloy | |
| Check Model | TLA+ | <kbd>K</kbd> |
| Simulate Model | TLA+ | <kbd>U</kbd> |
| Check Reachability | Alloy, TLA+ | <kbd>H</kbd> |
| Check Machine Closure | Alloy, TLA+ | <kbd>O</kbd> |
| Stop the Run | Alloy, TLA+ | <kbd>S</kbd> |
| Open Latest Instance | Alloy, TLA+ | <kbd>I</kbd> |
| Show Results | Alloy, TLA+ | <kbd>W</kbd> |
| Move Results to a New Window | Alloy, TLA+ | |

*Open Model in Java Alloy* is for comparing the results of the two versions. It is only there when the setting `vet.javaAlloyJar` names a jar.

The extension saves changed models before it runs a command.

## Settings

| Setting | Meaning |
|---|---|
| `vet.runLinkPlace` | Show the run links above the commands or on the words `run` and `check`. |
| `vet.modernTheme` | Show the visualizer in the colours of VS Code, or as in Java Alloy. |
| `vet.solver` | The solver for `run` and `check`: MiniSat, MiniSat with unsat cores, Glucose or CaDiCaL. |
| `vet.preventOverflow` | Leave out instances with a calculation whose result is not one of the numbers in the scope. |
| `vet.recursionDepth` | How many times a predicate or function can call itself. With -1, it cannot call itself. |
| `vet.languageServerPath` | Use another `vet` program than the one in the extension. It must report the engine protocol version that the extension supports; the extension checks `vet --version` at startup and names the mismatch if it does not. |
| `vet.javaAlloyJar` | The jar of Java Alloy, for *Open Model in Java Alloy* and for comparing the two versions. |
| `vet.useJavaLanguageServer` | Run the language server of that jar. |
| `vet.tlaConfirmSideEffects` | Ask before running a TLA+ model that imports side-effecting modules (`IOUtils`, `Json`, `CSV`, or a module that imports them). Machine-scoped, default on. |

## Requirements

One of these systems:

- macOS 14 or later, on a Mac with a processor of Apple or Intel.
- Linux, on a processor of ARM or Intel (64 bits).
- Windows 10 version 1903 or later, on a processor of Intel (64 bits).

Export to PDF works only on a Mac.

## Other Alloy extensions

Turn off other extensions for Alloy, because they give the same files a second language server or other colours.

## Development checks

For development you need Node.js 22 or later.

```bash
npm ci
npm run check
npm run lint
npm test
npm run test:coverage
npm run build
```

- `npm run check` type checks the extension and the webview.
- `npm run lint` runs ESLint on the TypeScript and JavaScript sources and tests.
- `npm test` runs the unit tests after compiling their entry points into `out/test`.
- `npm run test:coverage` runs the unit tests with Node's built-in coverage, prints a summary and writes `coverage/lcov.info`. It covers the source files loaded by the unit tests; there is no percentage threshold.
- `npm run build` removes `out/` and builds `out/extension.js` and `out/visualizer.js`.

The GitHub Actions workflow in `.github/workflows/ci.yml` runs type check, lint, unit tests with coverage and build on Node 22 for each push and pull request, and uploads the coverage report as an artifact.

`npm run test:editor` is separate and is not run in CI. It needs a display (or xvfb on Linux), an installed VS Code and the locally built alloy-cpp `bin/vet` program, which is not in the repository. See `Build.md` for running the tests in VS Code.

## Credits

Alloy was designed by [Daniel Jackson](https://people.csail.mit.edu/dnj/) and his students at MIT, and is developed by the [Alloy community](https://alloytools.org/). This extension began as a version of the [Alloy extension of Arash Sahebolamri](https://github.com/s-arash/VSCodeAlloyExtension) and was written anew in version 0.2.0.
