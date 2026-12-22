import * as vscode from 'vscode';
import { AlloySession } from './alloySession';

let session: AlloySession | undefined;

export async function activate(context: vscode.ExtensionContext): Promise<AlloySession> {
    session = new AlloySession(context);
    await session.start();
    return session;
}

export async function deactivate(): Promise<void> {
    await session?.stop();
}
