import { existsSync, realpathSync } from 'fs';

/** The name of a file without symbolic links, or the same name when there is no such file. Windows gets its own slashes. */
export function realPath(file: string): string {
    return existsSync(file) ? realpathSync.native(file) : file;
}
