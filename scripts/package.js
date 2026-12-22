// Builds the package of the extension for the platform of this machine, with
// the alloy program of a build of alloy-cpp, the mCRL2 tools that it runs, and
// the licenses of its solvers and of mCRL2:
//   node scripts/package.js <build folder of alloy-cpp> <build folder of mCRL2>
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');

const buildFolder = path.resolve(process.argv[2] || '');
const mcrl2BuildFolder = path.resolve(process.argv[3] || '');
const extensionFolder = path.join(__dirname, '..');
const programFolder = path.join(extensionFolder, 'bin');
const dependencies = path.join(buildFolder, '_deps');
const cacheOf = folder => fs.readFileSync(path.join(folder, 'CMakeCache.txt'), 'utf8');
const sourceOf = cacheText => cacheText.match(/^CMAKE_HOME_DIRECTORY:INTERNAL=(.+)$/m)[1];
const cache = cacheOf(buildFolder);
const mcrl2Tools = ['mcrl22lps', 'lps2lts', 'lts2pbes', 'pbessolve', 'ltsconvert', 'ltscompare', 'tracepp'];
const mcrl2BuildTools = path.join(mcrl2BuildFolder, 'stage', ...(process.platform === 'darwin' ? ['mCRL2.app', 'Contents'] : []), 'bin');

// The source folder of a solver, which CMake downloads or gets as an option.
function sourceFolder(solver) {
    const option = cache.match(new RegExp(`^FETCHCONTENT_SOURCE_DIR_${solver.toUpperCase()}:PATH=(.+)$`, 'm'));
    return option ? option[1] : path.join(dependencies, solver + '-src');
}

// The oldest macOS on which the programs must run.
const oldestMacOS = 14;
function requireOldestMacOS(program) {
    const loadCommands = execFileSync('otool', ['-l', program], { encoding: 'utf8' });
    const [, version] = loadCommands.match(/minos (\S+)/) || [];
    if (!(parseFloat(version) <= oldestMacOS))
        throw new Error(`${program} needs macOS ${version}. Build it for macOS ${oldestMacOS}, as Build.md describes.`);
    if (loadCommands.includes('@rpath/'))
        throw new Error(`${program} needs libraries that are not in the package. Build it as Build.md describes.`);
}
if (process.platform === 'darwin')
    [path.join(buildFolder, 'alloy'), ...mcrl2Tools.map(tool => path.join(mcrl2BuildTools, tool))].forEach(requireOldestMacOS);

fs.rmSync(programFolder, { recursive: true, force: true });
fs.mkdirSync(path.join(programFolder, 'licenses'), { recursive: true });
fs.copyFileSync(path.join(buildFolder, 'alloy'), path.join(programFolder, 'alloy'));
fs.mkdirSync(path.join(programFolder, 'mcrl2'));
for (const tool of mcrl2Tools) {
    fs.copyFileSync(path.join(mcrl2BuildTools, tool), path.join(programFolder, 'mcrl2', tool));
    execFileSync('strip', ['-x', path.join(programFolder, 'mcrl2', tool)]);
}
const mcrl2Source = sourceOf(cacheOf(mcrl2BuildFolder));
fs.copyFileSync(path.join(mcrl2Source, 'COPYING'), path.join(programFolder, 'licenses', 'mcrl2.txt'));
fs.copyFileSync(path.join(mcrl2Source, '3rd-party', 'dparser', 'LICENSE.txt'), path.join(programFolder, 'licenses', 'dparser.txt'));
fs.copyFileSync(path.join(sourceOf(cache), 'LICENSE'), path.join(programFolder, 'licenses', 'alloy-cpp.txt'));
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
