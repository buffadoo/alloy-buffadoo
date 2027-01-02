// Builds the package of the extension for one platform, with the program vet
// of a build of alloy-cpp and the licenses of its solvers:
//   node scripts/package.js <build folder of alloy-cpp> [<platform> <vet program>]
// Without a platform, it takes the platform of this machine and the program in
// the build folder.
const fs = require('fs'), path = require('path');
const { execFileSync } = require('child_process');
const provenance = require('./engineProvenance');

const buildFolder = path.resolve(process.argv[2] || '');
const platform = process.argv[3] || `${process.platform}-${process.arch}`;
const hostPlatform = `${process.platform}-${process.arch}`;
const programName = platform.startsWith('win32') ? 'vet.exe' : 'vet';
const program = path.resolve(process.argv[4] || path.join(buildFolder, programName));
const extensionFolder = path.join(__dirname, '..');
const programFolder = path.join(extensionFolder, 'bin');
const dependencies = path.join(buildFolder, '_deps');
const cacheOf = folder => fs.readFileSync(path.join(folder, 'CMakeCache.txt'), 'utf8');
const sourceOf = cacheText => {
    const match = cacheText.match(/^CMAKE_HOME_DIRECTORY:INTERNAL=(.+)$/m);
    if (!match) throw new Error(`No CMAKE_HOME_DIRECTORY in ${path.join(buildFolder, 'CMakeCache.txt')}.`);
    return match[1];
};
if (!fs.existsSync(path.join(buildFolder, 'CMakeCache.txt')))
    throw new Error(`No CMakeCache.txt in ${buildFolder}. Pass the build folder of alloy-cpp, as Build.md describes.`);
const cache = cacheOf(buildFolder);

// Check the program before changing the existing bin folder.
if (!fs.existsSync(program))
    throw new Error(`The vet program ${program} does not exist. Build alloy-cpp and pass its build folder or program path, as Build.md describes.`);
const { metadata } = provenance.prepareBundledEngine(program, { platform });
if (metadata.sourceRevision === 'unknown')
    console.warn('Warning: the bundled vet program reports source revision "unknown". Build inside a git checkout or configure alloy-cpp with -DALLOY_CPP_SOURCE_REVISION=<commit> to record its source.');

// The source folder of a solver, which CMake downloads or gets as an option.
function sourceFolder(solver) {
    const option = cache.match(new RegExp(`^FETCHCONTENT_SOURCE_DIR_${solver.toUpperCase()}:PATH=(.+)$`, 'm'));
    return option ? option[1] : path.join(dependencies, solver + '-src');
}

// The oldest macOS on which the programs must run.
const oldestMacOS = 14;
function requireOldestMacOS() {
    const loadCommands = execFileSync('otool', ['-l', program], { encoding: 'utf8' });
    const [, version] = loadCommands.match(/minos (\S+)/) || [];
    if (!(parseFloat(version) <= oldestMacOS))
        throw new Error(`${program} needs macOS ${version}. Build it for macOS ${oldestMacOS}, as Build.md describes.`);
    if (loadCommands.includes('@rpath/'))
        throw new Error(`${program} needs libraries that are not in the package. Build it as Build.md describes.`);
}
if (platform.startsWith('darwin'))
    requireOldestMacOS();

fs.rmSync(programFolder, { recursive: true, force: true });
fs.mkdirSync(path.join(programFolder, 'licenses'), { recursive: true });
fs.copyFileSync(program, path.join(programFolder, programName));
const copiedProgram = path.join(programFolder, programName);
if (provenance.sha256OfFile(copiedProgram) !== metadata.binarySha256)
    throw new Error(`The copied vet program ${copiedProgram} does not have the same SHA-256 as ${program}.`);
if (platform === hostPlatform) {
    const copiedOutput = provenance.versionTextForPackaging(copiedProgram, { platform, hostPlatform });
    const copiedCheck = provenance.checkEngineCompatibility(copiedOutput, metadata.protocolVersion,
        { programPath: copiedProgram, custom: false });
    if (!copiedCheck.compatible || copiedCheck.engine.version !== metadata.engineVersion
        || copiedCheck.engine.sourceRevision !== metadata.sourceRevision)
        throw new Error(`The copied vet program ${copiedProgram} reports different provenance from ${program}.`);
}
fs.writeFileSync(path.join(programFolder, 'engine.json'), provenance.formatEngineMetadata(metadata));
fs.copyFileSync(path.join(sourceOf(cache), 'LICENSE'), path.join(programFolder, 'licenses', 'alloy-cpp.txt'));
for (const solver of ['cadical', 'glucose', 'minisat', 'minisatprover'])
    fs.copyFileSync(path.join(sourceFolder(solver), 'LICENSE'), path.join(programFolder, 'licenses', solver + '.txt'));

// The published TLA+ modules that the program contains.
for (const modules of ['community', 'proofs'])
    fs.copyFileSync(path.join(sourceOf(cache), 'modules', modules, 'LICENSE'), path.join(programFolder, 'licenses', `tla-${modules}-modules.txt`));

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
execFileSync(process.execPath, [vsce, 'package', '--no-dependencies', '--target', platform],
    { cwd: extensionFolder, stdio: 'inherit' });
