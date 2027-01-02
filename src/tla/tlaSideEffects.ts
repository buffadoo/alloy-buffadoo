import { existsSync, readFileSync } from 'fs';
import * as path from 'path';

/** The standard modules whose operators can run programs, read files or write files. */
const sideEffectingStandardModules: ReadonlySet<string> = new Set(['CSV', 'IOUtils', 'Json']);

/** The standard modules that the program has without a file next to the model. */
const standardModules: ReadonlySet<string> = new Set([
    'Bags', 'CSV', 'FiniteSets', 'Integers', 'IOUtils', 'Json', 'Naturals', 'Randomization', 'Reals', 'RealTime',
    'Sequences', 'TLC', 'TLCExt', 'TLAPS', 'Toolbox', '_Possible'
]);

/**
 * The bundled modules whose source imports a side-effecting standard module. A file with the same name next to the
 * model overrides a bundled module, as in the program.
 */
const bundledModuleImports: ReadonlyMap<string, readonly string[]> = new Map([
    ['SVG', ['IOUtils']],
    ['ShiViz', ['Json']]
]);

/** The text without comments and strings, so that their words are not read as imports. */
function withoutCommentsAndStrings(text: string): string {
    let result = '';
    let offset = 0;
    while (offset < text.length) {
        if (text.startsWith('\\*', offset)) {
            const end = text.slice(offset).search(/[\r\n]/);
            offset = end === -1 ? text.length : offset + end;
            result += ' ';
        } else if (text.startsWith('(*', offset)) {
            let depth = 0;
            while (offset < text.length) {
                if (text.startsWith('(*', offset)) {
                    depth++;
                    offset += 2;
                } else if (text.startsWith('*)', offset)) {
                    depth--;
                    offset += 2;
                    if (depth === 0)
                        break;
                } else {
                    offset++;
                }
            }
            result += ' ';
        } else if (text[offset] === '"') {
            offset++;
            while (offset < text.length && text[offset] !== '"') {
                if (text[offset] === '\\')
                    offset++;
                offset++;
            }
            if (offset < text.length)
                offset++;
            result += '""';
        } else {
            result += text[offset++];
        }
    }
    return result;
}

function skipBlanks(text: string, offset: number): number {
    while (offset < text.length && /\s/.test(text[offset]))
        offset++;
    return offset;
}

function identifierAt(text: string, offset: number): { name: string, end: number } | undefined {
    const match = /^[A-Za-z_][A-Za-z0-9_]*/.exec(text.slice(offset));
    return match ? { name: match[0], end: offset + match[0].length } : undefined;
}

/** The modules that a TLA+ module names after EXTENDS or INSTANCE, without duplicates. */
export function importedModulesIn(text: string): string[] {
    const source = withoutCommentsAndStrings(text);
    const found: string[] = [];
    const keyword = /\b(EXTENDS|INSTANCE)\b/g;
    let match: RegExpExecArray | null;
    while ((match = keyword.exec(source))) {
        if (match[1] === 'INSTANCE') {
            const name = identifierAt(source, skipBlanks(source, keyword.lastIndex));
            if (name)
                found.push(name.name);
        } else {
            let offset = skipBlanks(source, keyword.lastIndex);
            while (true) {
                const name = identifierAt(source, offset);
                if (!name)
                    break;
                found.push(name.name);
                offset = skipBlanks(source, name.end);
                if (source[offset] !== ',')
                    break;
                offset = skipBlanks(source, offset + 1);
            }
        }
    }
    return [...new Set(found)];
}

/** The side-effecting modules that the checked module imports, directly or through local or bundled modules. */
export function sideEffectingModulesOf(moduleFile: string): string[] {
    const folder = path.dirname(moduleFile);
    const initialModule = path.basename(moduleFile, '.tla');
    const found = new Set<string>();
    const visited = new Set<string>();
    const visit = (name: string): void => {
        if (visited.has(name))
            return;
        visited.add(name);
        if (sideEffectingStandardModules.has(name)) {
            found.add(name);
            return;
        }
        if (standardModules.has(name))
            return;
        const localFile = path.join(folder, name + '.tla');
        if (existsSync(localFile)) {
            let text: string;
            try {
                text = readFileSync(localFile, 'utf8');
            } catch {
                return;
            }
            for (const imported of importedModulesIn(text))
                visit(imported);
            return;
        }
        const bundled = bundledModuleImports.get(name);
        if (bundled)
            for (const imported of bundled)
                visit(imported);
    };
    visit(initialModule);
    return [...found].sort();
}

export interface SideEffectGuardOptions {
    /** Whether the VS Code workspace is trusted. */
    isTrusted: boolean;
    /** The setting vet.tlaConfirmSideEffects. */
    confirmSideEffects: boolean;
}

export type SideEffectGuardDecision =
    | { action: 'allow', modules: string[] }
    | { action: 'confirm', modules: string[] }
    | { action: 'block', modules: string[] };

/** Whether to run a TLA+ check, ask for confirmation first, or refuse it. */
export function guardDecision(modules: string[], options: SideEffectGuardOptions): SideEffectGuardDecision {
    if (modules.length === 0)
        return { action: 'allow', modules };
    if (!options.isTrusted)
        return { action: 'block', modules };
    return options.confirmSideEffects ? { action: 'confirm', modules } : { action: 'allow', modules };
}

/** The guard decision for the module in this file. */
export function sideEffectGuardFor(moduleFile: string, options: SideEffectGuardOptions): SideEffectGuardDecision {
    return guardDecision(sideEffectingModulesOf(moduleFile), options);
}
