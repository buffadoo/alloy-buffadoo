import * as vscode from 'vscode';
import { Settings } from '../settings';

/** The path of the vet program of the setting alloy.languageServerPath, or else of the one in the extension. */
export function alloyProgram(context: vscode.ExtensionContext): string {
    return Settings.languageServerPath || context.asAbsolutePath(process.platform === 'win32' ? 'bin/vet.exe' : 'bin/vet');
}
