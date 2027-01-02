# Building the extension

You need Node.js 22 or later and a release build of alloy-cpp. On a Mac, build alloy-cpp for macOS 14, so that the package also works on older versions than your own:

```bash
cmake -S <alloy-cpp> -B <build folder> -G Ninja -DCMAKE_BUILD_TYPE=Release -DCMAKE_OSX_DEPLOYMENT_TARGET=14.0
```

```bash
cmake --build <build folder> --target vet
```

Make the package for the platform of this machine:

```bash
npm install
npm run package-extension -- <build folder of alloy-cpp>
```

`vet --version` reports the engine version, the engine/plugin protocol version and the git source revision, one field per line:

```
alloy-cpp 0.1.0
protocol 1
revision 11414b0bf8af8c03fa441167c913cb02e96c97c8
```

The extension checks the protocol version before it starts the language server, including a program named by `vet.languageServerPath`, and shows an actionable error when the program is missing, too old or too new. Packaging checks the same protocol and records the provenance in `bin/engine.json` inside the package, with `engineName`, `engineVersion`, `protocolVersion`, `sourceRevision`, `binary`, `binarySha256` and `pluginVersion`. Packaging fails if the bundled program is missing, has no readable version output or does not support the protocol in `package.json` (`vetEngineProtocol`). When packaging for another platform, packaging reads the `vet.version.txt` that the alloy-cpp build writes next to the program, because it cannot run the program on this machine.

Make the packages for all platforms, on a Mac with Docker. The first command builds the programs, and the second makes a package for each of them:

```bash
<alloy-cpp>/tools/platforms/build-programs.sh
```

```bash
npm run package-all -- <alloy-cpp>
```

Test the classes, and then the extension in a separate window of VS Code:

```bash
npm test
npm run test:editor
```

The second one runs `test/editor/alloy.js`, `test/editor/tla.js` and `test/editor/java.js` at the same time, each in its own window. The java test needs the jar of Java Alloy: the path of the setting `ALLOY_JAR`, or the one of a standard checkout of the Alloy repository. Without the jar it is skipped, as is every test without VS Code. `VSCODE_PROGRAM` names the program of the editor, and `ALLOY_TEST_TIMEOUT` and `ALLOY_TEST_UNTIL` give a test, or a single wait, more time. To test a package, unpack it and give its folder:

```bash
unzip -q <package>.vsix -d <folder>
npm run test:editor -- --extension <folder>/extension
```

Compare the colours with the tokens of the C++ Alloy lexer:

```bash
ELECTRON_RUN_AS_NODE=1 "/Applications/Visual Studio Code.app/Contents/MacOS/Code" test/colouring.js <vet program> <models>
```
