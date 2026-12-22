# Building the extension

You need Node.js 22 or later, a release build of alloy-cpp, and a build of [mCRL2](https://github.com/mCRL2org/mCRL2). On a Mac, build alloy-cpp for macOS 14, so that the package also works on older versions than your own. The environment variable is for CaDiCaL, which has its own makefile:

```bash
MACOSX_DEPLOYMENT_TARGET=14.0 cmake -S <alloy-cpp> -B <build folder> -G Ninja -DCMAKE_BUILD_TYPE=Release -DCMAKE_OSX_DEPLOYMENT_TARGET=14.0
```

```bash
MACOSX_DEPLOYMENT_TARGET=14.0 cmake --build <build folder> --target alloy
```

Build the mCRL2 tools as programs that need no other libraries. This needs Boost:

```bash
MACOSX_DEPLOYMENT_TARGET=14.0 cmake -S <mCRL2> -B <mCRL2 build folder> -G Ninja -DCMAKE_BUILD_TYPE=Release -DCMAKE_OSX_DEPLOYMENT_TARGET=14.0 -DBUILD_SHARED_LIBS=OFF -DMCRL2_ENABLE_GUI_TOOLS=OFF -DMCRL2_ENABLE_SYLVAN=OFF -DMCRL2_ENABLE_TOOL_TESTS=OFF
```

```bash
MACOSX_DEPLOYMENT_TARGET=14.0 cmake --build <mCRL2 build folder> --target mcrl22lps lps2lts lts2pbes pbessolve ltsconvert ltscompare tracepp
```

Make the package for the platform of this machine:

```bash
npm install
npm run package-extension -- <build folder of alloy-cpp> <mCRL2 build folder>
```

Test the classes, and then the extension in a separate window of VS Code:

```bash
npm test
npm run test:editor
```

Compare the colours with the tokens of the C++ Alloy lexer:

```bash
ELECTRON_RUN_AS_NODE=1 "/Applications/Visual Studio Code.app/Contents/MacOS/Code" test/colouring.js <alloy program> <models>
```
