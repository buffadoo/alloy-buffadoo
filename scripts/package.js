// Builds the package of the extension for the platform of this machine, with
// the alloy program of a build of alloy-cpp and the licenses of its solvers:
//   node scripts/package.js <build folder of alloy-cpp>
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');

const buildFolder = path.resolve(process.argv[2] || '');
const extensionFolder = path.join(__dirname, '..');
const programFolder = path.join(extensionFolder, 'bin');
const dependencies = path.join(buildFolder, '_deps');
const cache = fs.readFileSync(path.join(buildFolder, 'CMakeCache.txt'), 'utf8');

// The source folder of a solver, which CMake downloads or gets as an option.
function sourceFolder(solver) {
    const option = cache.match(new RegExp(`^FETCHCONTENT_SOURCE_DIR_${solver.toUpperCase()}:PATH=(.+)$`, 'm'));
    return option ? option[1] : path.join(dependencies, solver + '-src');
}

// The oldest macOS on which the program must run.
const oldestMacOS = 14;
if (process.platform === 'darwin') {
    const loadCommands = execFileSync('otool', ['-l', path.join(buildFolder, 'alloy')], { encoding: 'utf8' });
    const [, version] = loadCommands.match(/minos (\S+)/) || [];
    if (!(parseFloat(version) <= oldestMacOS))
        throw new Error(`The alloy program needs macOS ${version}. Build it for macOS ${oldestMacOS}, as Build.md describes.`);
}

fs.rmSync(programFolder, { recursive: true, force: true });
fs.mkdirSync(path.join(programFolder, 'licenses'), { recursive: true });
fs.copyFileSync(path.join(buildFolder, 'alloy'), path.join(programFolder, 'alloy'));
const alloySource = cache.match(/^CMAKE_HOME_DIRECTORY:INTERNAL=(.+)$/m)[1];
fs.copyFileSync(path.join(alloySource, 'LICENSE'), path.join(programFolder, 'licenses', 'alloy-cpp.txt'));
for (const solver of ['cadical', 'glucose', 'minisat', 'minisatprover'])
    fs.copyFileSync(path.join(sourceFolder(solver), 'LICENSE'), path.join(programFolder, 'licenses', solver + '.txt'));

// The licenses of the libraries that the build puts into the program of the extension.
const libraries = Object.entries(JSON.parse(fs.readFileSync(path.join(extensionFolder, 'package-lock.json'), 'utf8')).packages)
    .filter(([folder, { dev }]) => folder && !dev).map(([folder]) => folder);
for (const folder of libraries) {
    const license = fs.readdirSync(path.join(extensionFolder, folder)).find(name => /^licen[sc]e/i.test(name));
    if (!license) throw new Error('No license in ' + folder);
    const name = folder.replace(/^node_modules\//, '').replace(/\W+/g, '-');
    fs.copyFileSync(path.join(extensionFolder, folder, license), path.join(programFolder, 'licenses', name + '.txt'));
}

const vsce = path.join(extensionFolder, 'node_modules', '@vscode', 'vsce', 'vsce');
execFileSync(process.execPath, [vsce, 'package', '--no-dependencies', '--target', `${process.platform}-${process.arch}`],
    { cwd: extensionFolder, stdio: 'inherit' });
