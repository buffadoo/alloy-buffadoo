# Changelog

## 0.3.44

- The new view *Sequence* shows the steps of a trace as a sequence diagram, for Alloy and for TLA+. Each atom with variable fields, each element for which a TLA+ variable has a value, and each other variable has a column. An arrow goes from the thing that a step uses to the thing that the step changes, and Vet finds the arrows from the formulas of the model. A thing that a step only checks has no arrow. When a step uses no other thing with values, the arrow comes from what the step names, such as a cook who takes a knife. Each step has one line with one arrow, and below it what the step changes. A double-click on a long text below an arrow shows all of it. *Details* shows all arrows of each step and the values that it changes. An element that is in one thing at a time, such as a disk on a tower, is drawn inside the card of that thing. For Alloy, Vet finds from the fields of the sigs which atoms are drawn inside each other, such as the rooms of a hotel and the guests in them, and the name of the field is above the card. A field that leads back to an outer sig stays a value. When an atom would have several places, its card stays beside the others. A card also shows the values of the fields that cannot change, in gray above the others. You can choose other relations with *Inside*, and Vet remembers the choice for each model. *Play* shows the steps one after the other.
- A file beside the model can tell what the view *Sequence* draws inside what, such as `Hotel.view` for `Hotel.als`. A line such as `Lock in Room` draws each lock in its room. A line such as `association Channel.link` tells that a field is only a connection, so that nothing is drawn inside by it. The lines are the same for Alloy and TLA+. [How to write them](https://github.com/buffadoo/alloy-buffadoo/blob/main/docs/details.md#choose-what-is-drawn-inside-what)

## 0.3.43

- When an expression of a TLA+ model has no value in some state, you see the steps to that state.
- A TLA+ configuration file can have `ALIAS`. A counterexample then shows the values of that definition instead of the variables.
- A TLA+ property can use temporal formulas with names in `LET` and in the arguments of operators.
- A TLA+ model can pass an operator of an instance with parameters, such as `I!Add` for `I(k) == INSTANCE Inner`, to another operator.
- A `POSTCONDITION` of a TLA+ model is also evaluated after a counterexample and after *Simulate Model*. It can use `CounterExample` and `ToTrace` of the module `TLCExt`.
- `TLCGet` of a TLA+ model knows `"action"`, `"all"` and `"revision"`, and more values in `"config"` and `"stats"`. In an invariant, `"distinct"` counts the state that is checked, as in TLC.
- As in TLC, these mistakes in a TLA+ model are an error: a constant without a value, a constant that is replaced with a definition that uses a variable, two fields with the same name in a record, and a file with a module that has another name.
- As in TLC, a model value such as `p_1` has the type `p`. Comparing it with `q_1` or with a number is an error, and so is listing a set such as `{1, "a"}`.
- As in TLC, `TLCGet` gives an error for `"distinct"`, `"queue"` and `"generated"` in *Simulate Model*, and `"diameter"` is the number of the trace.
- A TLA+ model can use `TLCEvalDefinition`. `AssertEq` prints two values that are different, and `AssertError` compares the text of a false `Assert`.

## 0.3.42

- The *Before* and *After* cards have the same rows at the same height, and each value that the step changes is highlighted in both. A value that is absent before or after the step is a dash. The list of steps has the changes with the old and the new value.
- For a TLA+ model, the nested parts that a step does not change are folded in both cards, and you open them with a click.
- An element of a set has the field that tells it apart as its heading, such as `id: "b1"`. This is the same field in all steps of the trace.
- The cards with the values of a TLA+ trace stay readable in a narrow pane, for example when the source is open beside the trace. A card that is higher than the pane scrolls with the mouse wheel, and the next step starts at the top.
- A card with *Not finished* says why: *Stopped at the first counterexample* or *Stopped at an error*.
- For a TLA+ model that passes a variable on through two operators, Vet could leave out steps without a message, and so miss states and counterexamples. It now finds these steps.

## 0.3.41

- When a TLA+ model has an expression without a value, the card has the label *Error in the model* and always shows the message with its place. Before, the label was *Counterexample found*, and the message could be hidden until you clicked the card.
- When a trace is open and you run a model again, the trace of the new run replaces it. When the new run has no trace, the old one closes. You can still open it with its card.

## 0.3.40

- The steps of a TLA+ model with large values are readable. A step shows its action with short arguments. The selected step and the bar above the graphs show the nested structure of the arguments. The selected step shows only the parts of the values that it changes. An argument that is a variable of the model is not shown, because the state has its value.
- The cards in the graphs of a TLA+ model show the nested structure of a value: the elements of a set and the fields of a record are below each other, and the parts inside a part are indented.
- Click the name of an indented part to fold it, in the steps, in the bar and in the cards.

## 0.3.39

- *Check* and *Simulate* show the text that a TLA+ model writes with `Print` and `PrintT`. Before, such a model gave an error instead of a verdict.
- *Check* evaluates the specification and checks the formulas of a TLA+ module without variables. Before, it said that such a formula has no counterexample without a check. You can use such a module to see the value of an expression: `Spec == PrintT(1 + 1) /\ [][FALSE]_TRUE`.
- Actions with a condition that searches a large set are checked much faster.

## 0.3.38

- The TLA+ commands, their keys and the links *Check* and *Simulate* also work in the configuration file of a module. They are shown only for a `.cfg` file with a TLA+ module in the same folder.

## 0.3.37

- *Check* works in a module of the TLA+ Toolbox. When the module has no configuration file with its name, and `MC.tla` in the same folder extends the module, the extension checks the module with `MC.tla` and `MC.cfg`.

## 0.3.36

- When a TLA+ model has no counterexample, *Check Model* and *Simulate Model* also show an example of what the model can do. Click its card to walk through the steps in the visualizer.
- For a TLA+ model with a `VIEW`, the extension shows only counterexamples that the model allows. Before it says that there is no counterexample, it explores all states without the `VIEW`. This can take longer, and it does not end when the model has infinitely many states without the `VIEW`.
- The tab of the visualizer is called *Visualizer* instead of *Alloy Visualizer*.

## 0.3.35

- In a TLA+ property, `\EE` and `\AA` can be inside each other at any place, also with `~`, `[]`, `<>` and `~>` between them. For example, `\EE h : F /\ [] \EE k : G` is possible, where `G` uses both `h` and `k`.
- `\EE` can be used inside `F -+-> G`.
- The extension is now called Vet: Alloy and TLA+, and its program is called `vet`. The settings start with `vet` instead of `alloy`.
- The commands start with the language of the model, such as *Alloy: Run All Commands* and *TLA+: Check Model*. The Command Palette shows only the commands for the open file.
- When Java Alloy stops with an error, for example because the setting `vet.javaAlloyJar` names a file that does not exist, the extension shows the error.

## 0.3.34

- A TLA+ property can use `\EE` and `\AA` inside `[]`, `<>` and `~>`. For example, `[] \EE h : F` says that from every state on, there are values of the hidden variable `h` that make `F` true.

## 0.3.33

- A TLA+ property can use `\AA`. `\AA h : F` is true when `F` is true for all values of the hidden variable `h`.
- A TLA+ property can use `CASE` with temporal formulas, also with `\EE` and `\AA`.

## 0.3.32

- The evaluator also works for the trace of a TLA+ model. You type an expression, which can use the names of the module, and see its value in the shown state. `x'` is the value of the variable `x` in the next state.
- A TLA+ module cannot give a name a second meaning, as in the official TLA+ tools. An example is `\A x \in S : P` in a module with the variable `x`. The error tells where the name got its first meaning. A module that uses numbers must extend `Naturals`, `Integers` or `Reals`; it is not enough to extend `Sequences`, `TLC` or `Bags`.

## 0.3.31

- A TLA+ property can use `\EE` inside another `\EE`, and in combination with `/\`, `\/`, `=>`, `~`, `IF`, `\A` and `\E`. *Check Reachability* and *Check Machine Closure* also work for a specification with `\EE`.
- The check of a TLA+ model with infinitely many states also finds behaviours that make a property such as `<>IsOn` false.
- `SYMMETRY` also reduces the number of states for a TLA+ model with fairness for each process.

## 0.3.30

- A TLA+ model can run programs, and can read and write values and texts in files, with the module `IOUtils`. `IOSerialize` and `IODeserialize` use the file format of TLC.

## 0.3.29

- A TLA+ model can read and write files with the modules `Json` and `CSV`. The results are those of TLC, except that the fields of a record are written in the order of their names.

## 0.3.28

- The window shows the results for a TLA+ model as it does for Alloy. There is a card for each formula, and a click on a counterexample shows its trace, with a card for each step and the graph before and after it.

## 0.3.27

- The extension also checks TLA+ models. *Check TLA+ Model* examines all states of the module in the editor with its configuration file, and *Simulate TLA+ Model* examines random traces. *Check Reachability* and *Check Machine Closure* also work for a TLA+ module. The editor shows errors while you type, colours, definitions, references and an outline. Proofs are not checked, and PlusCal is not translated.

## 0.3.26

- The extension also works on Windows, on Linux and on Macs with a processor of Intel. There is one package for each system, and VS Code chooses the right one. Export to PDF works only on a Mac, and the other systems have export to PNG.

## 0.3.25

- Three new settings for `run` and `check`: `alloy.solver` chooses the solver, `alloy.preventOverflow` leaves out instances with a calculation whose result is not in the scope, and `alloy.recursionDepth` says how many times a predicate or function can call itself. The next run uses a changed setting. These settings replace the ones that you saved in Java Alloy. The trace checks do not use them.

## 0.3.24

- Internal changes only: the C++ version of Alloy keeps the position of an expression in one place. All answers are the same.

## 0.3.23

- Internal changes only: the parser of the C++ version of Alloy is simpler. All answers are the same.

## 0.3.22

- The parse tree shows the step after `fair` as you wrote it, as one formula. Before, it showed the parts of an `and` directly under `fair`.

## 0.3.21

- Find All References, Go to Definition and Rename work again when a model in the same folder has `fair` in the block of a `run` or `check`. The language server stopped at such a model.

## 0.3.20

- The extension no longer includes the mCRL2 tools. Check Refinement, Check Reachability and Check Machine Closure stay, and use the search of the C++ version of Alloy.

## 0.3.19

- Alloy says when an answer can depend on a number that is not in the scope. With the default scope, the numbers are -8 to 7, and 7 + 1 is not one of them. The answers of `run` and `check` are the same as before, and get a message. The trace checks no longer continue with -8 after 7: they leave out the traces with such a calculation, and say so. [details.md](docs/details.md#numbers-that-are-not-in-the-scope) has more about this.
- The new word `within` says that something happens soon enough: `within 2 no Knife.usedBy` is true when the knife is free now or in one of the next 2 states. You can use it in `run`, `check` and the trace checks. [checks.md](docs/checks.md#within-a-number-of-steps) has an example. Models that use `within` as a name keep working. Java Alloy cannot open a model with this word.
- The new word `fair` says that a step does not wait forever: with `fair releaseLock`, the step `releaseLock` happens again and again if it stays possible. You can use it in `run`, `check` and the trace checks, to check that something always happens in the end. [checks.md](docs/checks.md#fair-steps) has an example. Models that use `fair` as a name keep working. Java Alloy cannot open a model with this word.
- With `frame auto`, you no longer write in each step what stays the same: `pred releaseLock frame auto { no Lock.process' }` changes only `Lock.process`. After `except`, you write what else can change. When you point at `frame auto` in the editor, you see what the step can change. [checks.md](docs/checks.md#what-stays-the-same) has an example. Models that use these words as names keep working. Java Alloy cannot open a model with `frame auto`.
- The new word `enabled` says that a step is possible: `enabled releaseLock` is true in a state from which the step `releaseLock` can be taken. You can use it to find deadlocks and to write fairness, in `run`, `check` and the trace checks. [checks.md](docs/checks.md#possible-steps) has an example. Models that use `enabled` as a name keep working. Java Alloy cannot open a model with this word.
- The visualizer also shows steps for a model without `var`, when the model orders a sig with `util/ordering`, such as `State` or `Time`. Each atom of the sig is a state. The steps are cards with the names of their predicates, and the graphs show the states before and after a step, with the changes in yellow.
- The projection menu has a choice for each such sig, as in *Steps from each State to the next*. Click it to choose another sig, or to see the instance without steps.
- A comment above a predicate, such as `// step: The user turns the lamp on.`, gives the steps of that predicate a text. This replaces the numbered comments such as `// step 2:`, which are no longer read. The first step of a trace always has number 1.
- A step also shows the changes in the sigs of one atom that its predicate names, such as `Network` in `Network.packets' = Network.packets - p`. Before, these changes were under *Other changes* and not in the graph.
- After *Move Results to New Window*, the extension also opens the model next to the visualizer when another program is in front of VS Code.
- Check Reachability and Check Machine Closure also work for traces with liveness or fairness.
- A counterexample of Check Reachability no longer stops one state too early when the traces have `after` in another `after`.

## 0.3.18

- The steps of a trace are cards, as the results of the commands are.
- The graph shows the values of a field such as `state: one RoomState` in the box of the atom, also when all fields of the model have values from such a fixed set. In the room example, the box now shows that the state changes from Damaged to Free.
- When you go to a step and the model is not visible next to the visualizer, the extension opens it there and highlights the predicate of the step. This also works after *Move Results to New Window*. If you close the editor of the model, it stays closed until you double-click a step.

## 0.3.17

- The editor highlights the predicate of the step that the visualizer shows. After each line of the predicate, it shows the values at that step: those of the parameters, and those of the fields and sigs that can change. The tooltip of a line shows all its values. When you change the text of the predicate, the highlight goes away.
- Double-click a step to go to its predicate in the editor.
- The README has an animation of this, and a new one of Check Refinement.
- The predicates of the hotel example are on several lines, so that each line has its own values.

## 0.3.16

- Check Refinement shows a counterexample as a trace in the visualizer, with the values of the hidden variables. A red text marks the step that the coarse model does not allow.
- A step has the name of the predicate with its condition, such as `assignLock`, and no longer that of the predicate that it uses. A predicate about the first state no longer replaces the name of the first step.
- The left and right arrow keys choose the column with the cards or the column with the steps, which gets a blue border. The up and down arrow keys go to the previous and the next card or step in that column.
- The graph of a step also shows an atom that gets or loses an argument of the step as its value, such as the queue in which a process is placed.
- *Copy run* copies all commands of a run, with all steps of their instances, as text.
- The examples of the hotel, the lock and the groups show what happens in each step: a guest reserves a room and gets it, each process gets the lock, and a guest comes back in another group.

## 0.3.15

- The start page explains what Alloy is, and what this extension adds to it. It has two animations: running a model, and Check Refinement.
- The result of Check Refinement, Check Reachability and Check Machine Closure is now "No counterexample" or "Counterexample found".
- The lists of predicates for these checks no longer have the internal names of commands, such as run$1.

## 0.3.14

- Check Refinement can hide variables of the files that a model opens. A counterexample also shows the variables of those files.
- Check Refinement is faster for models with many details. A model of a quality system with several opened files had no answer after 30 seconds, and now has one after 1 second.

## 0.3.13

- Check Refinement is faster, most of all when the coarse model does not use the hidden variables. A model of a hotel room with key cards had no answer after 70 seconds, and now has one after 1 second.

## 0.3.12

- Check Refinement now leaves out the steps that change only hidden variables, as in TLA+. A detailed model can therefore have more steps than the coarse one. You can still choose to compare each state.
- The page about the checks and value sigs is rewritten. It has a small model for each of them, and shows what regular Alloy answers. The rules are on a second page.

## 0.3.11

- A new page explains Check Refinement, Check Reachability, Check Machine Closure and value sigs, with models that you can open: [docs/checks.md](https://github.com/buffadoo/alloy-buffadoo/blob/main/docs/checks.md).

## 0.3.10

- Copy also puts a picture of the graphs on the clipboard, for programs that do not take the images inside the formatted text.
- The item Copy Image of the Graphs is now the button Copy image beside Copy.

## 0.3.9

- A copied instance also has its graphs when a program leaves out the images: as text in the language of Mermaid, and as the names of image files in the temporary folder.
- The new item Copy Image of the Graphs in the menu ⋯ copies only a picture of the graphs, with the states before and after the step beside each other.

## 0.3.8

- The view Table shows only the rows that a step changes, with the old values before the step and the new ones in yellow after it. The button Only what changed shows all rows again. A step that changes nothing, and an instance without a trace, still have all tables.
- The new button Copy copies the command and its result, all states of the instance and the graphs of the shown step. Ctrl+C (Cmd+C on macOS) does the same when no text is selected. In the modern theme this key no longer asks for a new configuration, which stays in the menus.

## 0.3.7

- An instance opens faster. The server makes and sends it once with all the choices of the visualizer, instead of three or four times, and draws the graphs itself only for the theme of Java Alloy and for an export.

## 0.3.6

- The visualizer draws graphs with many arrows faster, about twice as fast for a graph with 64 boxes and hundreds of arrows. The places of the boxes and arrows are the same.

## 0.3.5

- The Marketplace no longer lists the extension under the tag Java, which it does not need.

## 0.3.4

- A right click on a box of the graph can show only that atom and its neighbours, hide the atom, or hide all atoms of its sig. A right click on an arrow can hide the arrows of its relation or show only those.
- A line above the graph names the filters, and a click on a filter removes it. The filters stay when you go to another step or another instance.

## 0.3.3

- The results of the commands and the instance are in one window, with the cards at the left and the instance at the right. The view Alloy at the bottom is gone. The new command Show Results opens the window again.
- A click on a card shows its instance. The up and down arrow keys go to the previous and the next instance, and the left and right arrow keys to the previous and the next step of a trace.
- The new command Move Results to a New Window, also a button above the results, gives the results a window of their own.
- An instance that you open starts at its first step, and not at the step of the instance before it.
- The views Table and Text show what a step changed in yellow.
- Closing the window closes all its instances, so it does not open again with another instance.

## 0.3.2

- A model can have value sigs, such as `value sig Group { members: set Node }`. Two groups with the same members are the same group, and `Group[x]` is the group whose members are `x`. A warning tells when the scope has too few atoms for all values. Java Alloy cannot open a model with a value sig.
- Check Refinement also compares predicates with fairness and liveness, such as `always eventually press`. A counterexample then says from which state the trace repeats.
- The results of the commands of a run are below each other in the Alloy view, in the order of the model. A command without a name shows its text, such as `Run { no Key } for 2`, and not the number that Alloy gives it.
- Models in Markdown files run, as in Java Alloy. The first line of the file must be `---`, the start of a header that ends with a second line `---`. A model can also open a module that is in a Markdown file.

## 0.3.1

- The new command Check Machine Closure answers whether every start of a trace can still go on to a trace that satisfies a fairness predicate.

## 0.3.0

- The new command Check Refinement answers whether every trace of one predicate is a trace of another when you hide variables. Check Reachability answers whether a predicate can still become true from every state. Both check traces of any length.
- The extension includes the mCRL2 tools that these commands use.

## 0.2.4

- The licence of the `alloy` program names Buffadoo.

## 0.2.3

- The source of the extension is in a new repository, `buffadoo/alloy-buffadoo`.

## 0.2.2

- On a Mac the extension needs macOS 14 or later, and a processor of Apple.

## 0.2.1

- A step shows the text that a comment in the model gives it, as in `// step 2: The user turns the lamp on.`. The first text is about the state in which the trace starts, and the steps get the numbers of the comments.
- The end of a trace has a list of the values that a step set and that no later step changed. A click on the number of a step shows the step.
- The button "others are also true" works again.

## 0.2.0

- The extension is written anew, and is called `alloy-buffadoo`. Uninstall `buffadoo.alloy` before you install it.
- The results of commands are cards in the view Alloy at the bottom, with the outcome, the time and a button for the instance.
- The commands have new names and new keys, which start with Ctrl+Alt+A. New are Choose a Command to Run and Stop the Run.
- A changed model is saved before a command runs.
- The setting `alloy.runLinkPlace` replaces `alloy.commandHighlightMode`.
- The jar of Java Alloy is no longer in the extension. The setting `alloy.javaAlloyJar` names a jar for Open Java Alloy and for the Java language server.

## 0.1.17

- The table of a step and the graphs have the same colours and marks: green for new, red for gone and orange for changed. This is also so for arrows and for the sets of an atom.
- The colour of a sig is a line at the left of its boxes, so that a strong colour means a change. A red arrow is still a contradiction.
- Pointing at an atom in the table shows it in the graphs, and the other way around. A click on it in the table moves the graphs to it.
- The graphs only colour the changes that the table shows. An atom that is in the table and not in the graphs is marked "not in the picture".

## 0.1.16

- Names in the table with the changes stay on one line. The column with the steps gets wider when a name needs it, unless you have set its width yourself.
- The table has gray lines.

## 0.1.15

- The changes of a step are grouped by atom, as in the graph. An atom that is new or gone is marked so, and a set that an atom got into or left is a line with "yes" and "no".
- The column "Before" is only there when a value has an old value.
- The entry "Start" is gone. Its values are behind the button above the graph.

## 0.1.14

- The changes of a step are a table with a column "Before" and a column "After", so that all old values and all new values are aligned. The column with the steps is wider.

## 0.1.13

- The name of a step is the name of the predicate exactly as the model has it, as in `switchLight`, so that it can be found in the model.

## 0.1.12

- The column on the left lists the steps of a trace, each with its number, its name and its arguments. The selected step also shows what it changes. States are no longer entries of the list.
- An atom that is new or gone is one line with its values below it.
- The graphs of a step are titled "Before" and "After". All values of a state are behind a button next to the title, and the tooltip has the number that Alloy gives the state.

## 0.1.11

- Each step of a trace has the name of the predicate that the `run` command requires at that step, written as words, as in "switch light" for `switchLight`. Its arguments are in brackets. Other predicates that are also true for the step are behind "N others are also true".
- In the trace on the left a state is a box with its values, and a step is an arrow between two states with its name and what it changes.
- A step for which the model has no predicate says so, and a step that changes nothing is marked.
- The magic layout of a trace no longer projects over a type, which hid the atoms that change.
- Names in cards, arrows and lists have no module path. The tooltip shows it.
- A model that a command can run no longer has errors about ambiguous names in the editor, and has its Execute links.

## 0.1.10

- The modern theme draws the graph itself: atoms are cards with their values in two columns, arrows are curved lines with a label, and many unchanged values are folded.
- An atom is at the same place before and after a step. A changed value shows the old and the new one, and "+" and "−" mark the arrows that the step adds and removes.
- Dragging moves a card or the graph, the wheel moves it and with Ctrl or Cmd zooms, and pointing at a card shows its arrows.
- The toolbar is above the whole page, and the trace shows changes in fewer words.

## 0.1.9

- The visualizer has a modern look in the colours and the font of VS Code, also in a dark theme. One toolbar replaces the menu bar, the buttons with images and the overview of the states, and the trace on the left is a timeline. The menus of the menu bar are under "⋯".
- "Modern Theme" in the Theme menu switches between the modern look and the look of Java's Alloy. The setting is `alloy.modernTheme`.
- With the light colours a red arrow always means that two relations contradict each other. Its label says which, as in "book contradicts chapters".

## 0.1.8

- "Draw inside" in the toolbar draws the atoms of a relation inside each other, such as the chapters of a book. The values of an atom are lines in its box, with the value before and after a step. The list has the relations by which each atom has at most one whole. The theme panel has the choice for every relation, and a theme file saves it.
- An arrow from a part back to its whole is hidden. When it goes to another atom, it is thick and red.
- The graph has light colours with a darker border. "Light colours" in the projection menu turns this off.

## 0.1.7

- A step is named after its action, such as `switch[Light0]`, and no longer after the test predicate that uses the action.
- The graph and the column show the changes that the predicate of the step is about. The rest is in a closed tree "Other changes" in the column. "Only the changes of the predicate" in the projection menu turns this off.
- The names of sigs and atoms are without the path of their module, unless two sigs have the same name.
- For a sig with many atoms the column shows only the atoms that it got and lost.

## 0.1.6

- The predicates of a step stand out: as a colored label between the states in the column, and in a bar above the graphs.

## 0.1.5

- The graph shows the sig of each atom with its parents, as in "Version extends Entity". "Sig and parents of each atom" in the projection menu turns this off.

## 0.1.4

- The states of a trace list only what changed. What stayed the same is in a closed tree of sigs, atoms and fields.
- When nothing changes in a step, the visualizer shows the whole instance once.
- The toolbar and the menus of the visualizer look and work as in Java's Alloy: images, tool tips, keys, the Window menu with the open instances, and the arrow keys in a menu.

## 0.1.3
- The menus of the visualizer work as a menu bar: only one is open at a time, a second click or Escape closes it, and moving the mouse goes to the next menu. Export To opens when the mouse is on it.

## 0.1.2

- The visualizer shows a trace in a column on the left: the variables of each state, with what changed since the state before. The graphs on the right show the states before and after the step.
- Each step of the trace shows the predicates of the model that are true for it, with their arguments, such as `delete[File2]`. These are the predicates that refer to the next state with `'` or `after`.
- The arrow keys walk through the steps of the trace; Home and End go to the first and the last one.
- "Only what changed" in the projection menu hides the atoms and the arrows that are the same in both states. It is on at first; turn it off to see the full instance.

## 0.1.1
- The visualizer shows a graph at the scale that fits the panel, also after the panel changes size, until you zoom in or out.
- An instance that you open gets the Magic Layout, unless you loaded, changed or reset the theme.

## 0.1.0
- First version by Buffadoo.
- The extension includes the C++ version of Alloy and runs its language server by default, so Java is no longer needed for editing, running commands and the visualizer.
- Added the setting `alloy.languageServerPath`, which names another program of the C++ version of Alloy.
- Added the setting `alloy.useJavaLanguageServer`, which runs the language server of Java Alloy instead, for testing.
- Added the visualizer in VS Code, with the C++ language server.
- The visualizer and the output of commands stay visible when their panel moves to another window.
- Added the commands Execute Latest Command, Show Metamodel and Show Parse Tree.
- Added syntax highlighting for Alloy 6, with the temporal keywords. The extension no longer needs the extension alloy-vscode.
