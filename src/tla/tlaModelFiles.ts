import { existsSync, readFileSync } from 'fs';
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
