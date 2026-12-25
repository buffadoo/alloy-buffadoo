// Builds the packages of the extension for all platforms, with the programs
// that tools/platforms/build-programs.sh of alloy-cpp has built:
//   node scripts/package-all.js <alloy-cpp>
const path = require('path');
const { execFileSync } = require('child_process');

const programs = path.join(path.resolve(process.argv[2] || ''), 'build', 'platforms');
const buildFolder = path.join(programs, 'work-darwin-arm64');
// The program for Linux needs no libraries, so it also runs on Alpine.
const programOf = {
    'win32-x64': 'win32-x64/alloy.exe',
    'linux-x64': 'linux-x64/alloy',
    'linux-arm64': 'linux-arm64/alloy',
    'alpine-x64': 'linux-x64/alloy',
    'alpine-arm64': 'linux-arm64/alloy',
    'darwin-x64': 'darwin-x64/alloy',
    'darwin-arm64': 'darwin-arm64/alloy'
};
for (const [platform, program] of Object.entries(programOf))
    execFileSync(process.execPath, [path.join(__dirname, 'package.js'), buildFolder, platform, path.join(programs, program)],
        { stdio: 'inherit' });
