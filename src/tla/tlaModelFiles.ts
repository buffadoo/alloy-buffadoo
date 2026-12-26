import { existsSync, readFileSync, readdirSync } from 'fs';
import * as path from 'path';

/** The files that the program needs to check a TLA+ module. */
export interface TlaModelFiles {
    moduleFile: string;
    configurationFile: string;
}

function extendedModulesIn(text: string): string[] {
    const names = /^\s*EXTENDS\s+(\w+(?:\s*,\s*\w+)*)/m.exec(text);
    return names ? names[1].split(/\s*,\s*/) : [];
}

/** The names of the files in the folder with this extension, which starts with a dot. */
export function filesWith(extension: string, folder: string): string[] {
    return existsSync(folder) ? readdirSync(folder).filter(name => name.endsWith(extension)) : [];
}

/** Whether the file can say what to check in a TLA+ module: other programs also have files with this extension. */
export function isTlaConfiguration(file: string): boolean {
    return file.endsWith('.cfg') && filesWith('.tla', path.dirname(file)).length > 0;
}

/** The module with the name of the configuration file. */
export function modelFilesOfConfiguration(configurationFile: string): TlaModelFiles | undefined {
    const moduleFile = configurationFile.replace(/\.cfg$/, '.tla');
    return existsSync(moduleFile) ? { moduleFile, configurationFile } : undefined;
}

/**
 * The module with the configuration file of the same name. Without that file, these are MC.tla and MC.cfg in
 * the same folder when MC extends the module: the TLA+ Toolbox writes the values of the constants there.
 */
export function modelFilesOf(moduleFile: string): TlaModelFiles | undefined {
    const configurationFile = moduleFile.replace(/\.tla$/, '.cfg');
    if (existsSync(configurationFile))
        return { moduleFile, configurationFile };
    const folder = path.dirname(moduleFile);
    const toolbox = { moduleFile: path.join(folder, 'MC.tla'), configurationFile: path.join(folder, 'MC.cfg') };
    const isComplete = existsSync(toolbox.moduleFile) && existsSync(toolbox.configurationFile);
    return isComplete && extendedModulesIn(readFileSync(toolbox.moduleFile, 'utf8')).includes(path.basename(moduleFile, '.tla'))
        ? toolbox : undefined;
}
