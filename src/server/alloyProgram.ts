import * as vscode from 'vscode';
import { Settings } from '../settings';

/** The path of the alloy program of the setting alloy.languageServerPath, or else of the one in the extension. */
export function alloyProgram(context: vscode.ExtensionContext): string {
    return Settings.languageServerPath || context.asAbsolutePath(process.platform === 'win32' ? 'bin/alloy.exe' : 'bin/alloy');
}
