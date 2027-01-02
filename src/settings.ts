import * as vscode from 'vscode';

/** Where the editor shows the link that runs a command of a model. */
export type RunLinkPlace = 'aboveCommand' | 'onKeyword';

/** The settings of the extension, read each time they are used. */
export class Settings {
    static readonly runLinkPlaceName = 'vet.runLinkPlace';
    static readonly modernThemeName = 'vet.modernTheme';

    static get runLinkPlace(): RunLinkPlace {
        return this.values.get<RunLinkPlace>('runLinkPlace', 'aboveCommand');
    }

    static get modernTheme(): boolean {
        return this.values.get<boolean>('modernTheme', true);
    }

    /** Whether to ask before a TLA+ check runs a model with side-effecting modules. */
    static get tlaConfirmSideEffects(): boolean {
        return this.values.get<boolean>('tlaConfirmSideEffects', true);
    }

    static async setModernTheme(on: boolean): Promise<void> {
        await this.values.update('modernTheme', on, vscode.ConfigurationTarget.Global);
    }

    /** The program that replaces the one in the extension, or an empty text. */
    static get languageServerPath(): string {
        return this.values.get<string>('languageServerPath', '');
    }

    /** The jar of Java Alloy, or an empty text. */
    static get javaAlloyJar(): string {
        return this.values.get<string>('javaAlloyJar', '');
    }

    static get useJavaLanguageServer(): boolean {
        return this.values.get<boolean>('useJavaLanguageServer', false);
    }

    private static get values(): vscode.WorkspaceConfiguration {
        return vscode.workspace.getConfiguration('vet');
    }
}
