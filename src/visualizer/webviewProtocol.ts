// The messages between the extension and the visualizer page, with the types
// that both sides use and the checks that the receiver makes before it uses a
// message. The module has no imports that run: the types of the view come from
// the page and are erased.
import type { Run } from '../runs/runHistory';
import type { ExportSizes } from '../../webview/ExportDialog';
import type { DrawCommand } from '../../webview/JavaDrawing';
import type { TextMeasures, TextsToMeasure } from '../../webview/TextMeasures';
import type { Drawing, Trace, View } from '../../webview/View';
import type { ViewFileChange, VisualizerView } from './visualizerView';

/** The view that the server sends to the visualizer: what the page shows and what the extension uses. */
export type ShowViz = View & VisualizerView;

/** An empty payload, for messages that only name an action. */
export type EmptyPayload = Record<string, never>;

export interface InstanceId {
    id: number;
}

export interface InstancePane extends InstanceId {
    pane: number;
}

/** A new drawing of one pane of the shown instance. */
export type ShowGraph = Drawing & InstancePane;

export interface ViewerEvent extends InstancePane {
    kind: ViewerEventKind;
    x: number;
    y: number;
    viewportWidth: number;
    viewportHeight: number;
}

export type ViewerEventKind = 'zoomToFit' | 'zoomIn' | 'zoomOut' | 'move' | 'drag' | 'exit' | 'popup' | 'press' | 'release';

/** An action of the user, as VizAction of the server takes it. */
export interface VizAction extends InstanceId {
    action: string;
    mode?: string;
    state?: number;
    [option: string]: unknown;
}

export interface ThemeMenuChoice extends InstanceId {
    item: string;
    themeFile: string;
    changedStates: number;
}

export interface FileMenuChoice extends InstanceId {
    item: string;
}

export interface SaveImages extends InstanceId {
    imageStart: string;
    images: string[];
}

export interface CopyFailed extends InstanceId {
    reason: string;
    text?: string;
}

/** The change of a view file that a drag in the Sequence view asks for. */
export type ChangeViewFile =
    | ({ id: number } & Extract<ViewFileChange, { sentence: string }>)
    | ({ id: number } & Extract<ViewFileChange, { part: string, whole: string }>);

/** The drawing of a pane at the size of the image, for a PNG. */
export interface ImageDrawing {
    width: number;
    height: number;
    commands: DrawCommand[];
}

/** What the user chose in the export dialog, with the instance and pane of the drawing. */
export type ImageChoice =
    | { id: number; pane: number; kind: 'pdf'; dpi: number }
    | { id: number; pane: number; kind: 'png'; dpi: number; scale: number; widthInPixel?: number; heightInPixel?: number };

type OmitDistributive<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

/** What the export dialog sends, without the instance and pane that it adds. */
export type ImageChoicePayload = OmitDistributive<ImageChoice, 'id' | 'pane'>;

/** The drawing that the page renders to PNG. */
export interface RenderPng extends InstancePane {
    scale: number;
    dpi: number;
    file: string;
    drawing: ImageDrawing;
}

/** The PNG pixels and the choices that the extension sent with the drawing. */
export interface PngPixels extends InstancePane {
    scale: number;
    dpi: number;
    file: string;
    pixels: string;
}

/** An instance of a run, with its file and its trace, for copying a run as text. */
export interface CopiedInstanceOfRun {
    link: string;
    xml: string;
    variables: Trace | null;
}

/** What the page needs to copy an instance. */
export type InstanceContent =
    | { error: string }
    | { xml: string; view: View; imageStart: string; error?: undefined };

export interface RunsMessage {
    runs: Run[];
    shownLink?: string;
}

export interface RunToCopy {
    number: number;
    instances: CopiedInstanceOfRun[];
}

export interface ExportDialogDone {
    close: boolean;
}

export interface ExportDone {
    dpi: number;
}

export interface ModernThemeMessage {
    on: boolean;
}

/** The data of each message that the extension sends to the page, by method. */
export interface HostToWebviewDataMap {
    measureTexts: TextsToMeasure;
    showViz: ShowViz;
    closeViz: EmptyPayload;
    runs: RunsMessage;
    showGraph: ShowGraph;
    exportDialog: ExportSizes;
    exportDialogDone: ExportDialogDone;
    exportDone: ExportDone;
    modernTheme: ModernThemeMessage;
    renderPng: RenderPng;
    instanceToCopy: InstanceContent;
    runToCopy: RunToCopy;
}

/** The data of each message that the page sends to the extension, by method. */
export interface WebviewToHostDataMap {
    ready: EmptyPayload;
    measuredTexts: TextMeasures;
    pngPixels: PngPixels;
    vizAction: VizAction;
    viewerEvent: ViewerEvent;
    closeGraph: InstanceId;
    themeMenu: ThemeMenuChoice;
    fileMenu: FileMenuChoice;
    exportDialog: InstancePane;
    exportImage: ImageChoice;
    modernTheme: ModernThemeMessage;
    openStepSource: InstanceId;
    copyInstance: InstanceId;
    copyRun: { number: number };
    copyRunText: { text: string };
    openResult: { link: string };
    stopRun: EmptyPayload;
    showProblems: EmptyPayload;
    clearResults: EmptyPayload;
    createViewFile: InstanceId;
    changeViewFile: ChangeViewFile;
    saveImages: SaveImages;
    copyFailed: CopyFailed;
}

export type HostToWebviewMethod = keyof HostToWebviewDataMap;
export type HostToWebviewMessageOf<M extends HostToWebviewMethod> = { method: M; data: HostToWebviewDataMap[M] };
export type HostToWebviewMessage = { [M in HostToWebviewMethod]: HostToWebviewMessageOf<M> }[HostToWebviewMethod];
/** What the page does with each message that the extension sends, by method. */
export type HostToWebviewHandlers = { [M in HostToWebviewMethod]: (data: HostToWebviewDataMap[M]) => unknown };

export type WebviewToHostMethod = keyof WebviewToHostDataMap;
export type WebviewToHostMessageOf<M extends WebviewToHostMethod> = { method: M; data: WebviewToHostDataMap[M] };
export type WebviewToHostMessage = { [M in WebviewToHostMethod]: WebviewToHostMessageOf<M> }[WebviewToHostMethod];
/** What the extension does with each message that the page sends, by method. */
export type WebviewToHostHandlers = { [M in WebviewToHostMethod]: (data: WebviewToHostDataMap[M]) => unknown };

/** The methods of the page that are about the shown instance, and whose message the page adds its id to. */
export type InstanceBoundWebviewMethod = {
    [M in WebviewToHostMethod]: WebviewToHostDataMap[M] extends { id: number } ? M : never
}[WebviewToHostMethod];

export type InstanceBoundData<M extends InstanceBoundWebviewMethod> =
    OmitDistributive<Extract<WebviewToHostDataMap[M], { id: number }>, 'id'>;

/** Makes a message about the shown instance, adding the id of the instance. */
export function instanceMessage<M extends InstanceBoundWebviewMethod>(
    method: M, id: number, data: InstanceBoundData<M>
): WebviewToHostMessageOf<M> {
    return { method, data: { ...data, id } } as unknown as WebviewToHostMessageOf<M>;
}

/** Calls the handler of a message that the extension sent to the page. */
export function dispatchHostToWebview(handlers: HostToWebviewHandlers, message: HostToWebviewMessage): void {
    (handlers as { [M in HostToWebviewMethod]: (data: unknown) => unknown })[message.method](message.data);
}

/** Calls the handler of a message that the page sent to the extension. */
export function dispatchWebviewToHost(handlers: WebviewToHostHandlers, message: WebviewToHostMessage): void {
    (handlers as { [M in WebviewToHostMethod]: (data: unknown) => unknown })[message.method](message.data);
}

export type ParseResult<T> = { ok: true; message: T } | { ok: false; error: string };

function fail(error: string): { ok: false; error: string } {
    return { ok: false, error };
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
    return typeof value === 'number' && Number.isFinite(value);
}

function isStringArray(value: unknown): value is string[] {
    return Array.isArray(value) && value.every(item => typeof item === 'string');
}

function isNumberArray(value: unknown): value is number[] {
    return Array.isArray(value) && value.every(isFiniteNumber);
}

function checkFields(data: unknown, check: (record: Record<string, unknown>) => string | undefined): string | undefined {
    return isRecord(data) ? check(data) : 'data must be an object';
}

function checkNumber(data: Record<string, unknown>, key: string): string | undefined {
    return isFiniteNumber(data[key]) ? undefined : `${key} must be a finite number`;
}

function checkString(data: Record<string, unknown>, key: string): string | undefined {
    return typeof data[key] === 'string' ? undefined : `${key} must be a string`;
}

function checkBoolean(data: Record<string, unknown>, key: string): string | undefined {
    return typeof data[key] === 'boolean' ? undefined : `${key} must be a boolean`;
}

function checkArray(data: Record<string, unknown>, key: string): string | undefined {
    return Array.isArray(data[key]) ? undefined : `${key} must be an array`;
}

function checkStringArrayField(data: Record<string, unknown>, key: string): string | undefined {
    return isStringArray(data[key]) ? undefined : `${key} must be an array of strings`;
}

function checkArrayOf(data: Record<string, unknown>, key: string, check: (item: unknown) => string | undefined): string | undefined {
    const value = data[key];
    if (!Array.isArray(value))
        return `${key} must be an array`;
    for (const item of value) {
        const error = check(item);
        if (error)
            return `${key}: ${error}`;
    }
    return undefined;
}

function checkRecordField(data: Record<string, unknown>, key: string): string | undefined {
    return isRecord(data[key]) ? undefined : `${key} must be an object`;
}

function checkOptionalObject(value: unknown): string | undefined {
    return value === null || value === undefined || isRecord(value) ? undefined : 'must be an object or null';
}

function checkEmptyObject(data: unknown): string | undefined {
    return checkFields(data, () => undefined);
}

function checkInstanceId(data: unknown): string | undefined {
    return checkFields(data, record => checkNumber(record, 'id'));
}

function checkInstancePane(data: unknown): string | undefined {
    return checkFields(data, record => checkNumber(record, 'id') ?? checkNumber(record, 'pane'));
}

function checkMeasuredText(value: unknown): string | undefined {
    return checkFields(value, record =>
        checkString(record, 'text') ?? checkNumber(record, 'width') ?? checkNumber(record, 'height'));
}

function checkTraceFont(record: Record<string, unknown>): string | undefined {
    const font = record.traceFont;
    if (!isRecord(font))
        return 'traceFont must be an object';
    if (!isFiniteNumber(font.ascent))
        return 'traceFont.ascent must be a finite number';
    return isNumberArray(font.digitWidths) ? undefined : 'traceFont.digitWidths must be an array of numbers';
}

function checkTextMeasures(data: unknown): string | undefined {
    return checkFields(data, record =>
        checkNumber(record, 'id')
        ?? checkArrayOf(record, 'plain', checkMeasuredText)
        ?? checkArrayOf(record, 'bold', checkMeasuredText)
        ?? checkNumber(record, 'maxAscent')
        ?? checkNumber(record, 'maxAscentAndDescent')
        ?? checkTraceFont(record));
}

function checkTextsToMeasure(data: unknown): string | undefined {
    return checkFields(data, record =>
        checkNumber(record, 'id')
        ?? checkStringArrayField(record, 'plain')
        ?? checkStringArrayField(record, 'bold'));
}

function checkCommands(value: unknown): string | undefined {
    if (!Array.isArray(value))
        return 'commands must be an array';
    if (value.length === 0)
        return 'commands must not be empty';
    for (const command of value)
        if (!Array.isArray(command) || typeof command[0] !== 'string')
            return 'each command must be an array that names a call';
    return undefined;
}

function checkDrawing(value: unknown): string | undefined {
    return checkFields(value, record =>
        checkNumber(record, 'width') ?? checkNumber(record, 'height') ?? checkCommands(record.commands));
}

/** The graph of a pane, which is a drawing or the error that Java shows instead. */
function checkPaneDrawing(value: unknown): string | undefined {
    return checkFields(value, record =>
        typeof record.error === 'string' ? undefined : checkDrawing(value));
}

function checkTraceDrawing(value: unknown): string | undefined {
    return checkFields(value, record => checkNumber(record, 'height') ?? checkCommands(record.commands));
}

/** The trace, of which the page reads the states, the predicates and the shown step. */
function checkTrace(value: unknown): string | undefined {
    return checkFields(value, record =>
        checkArray(record, 'states')
        ?? checkArray(record, 'predicates')
        ?? checkNumber(record, 'loop')
        ?? checkNumber(record, 'before')
        ?? checkNumber(record, 'after'));
}

const viewModes = ['viz', 'txt', 'table', 'tree', 'sequence'];

function checkView(value: unknown): string | undefined {
    if (!isRecord(value))
        return 'view must be an object';
    if (typeof value.mode !== 'string' || !viewModes.includes(value.mode))
        return 'mode must be a view mode';
    return checkNumber(value, 'id')
        ?? checkArray(value, 'toolbar')
        ?? checkArray(value, 'instanceMenu')
        ?? checkArray(value, 'windowMenu')
        ?? checkRecordField(value, 'projection')
        ?? checkArray(value, 'typePanels')
        ?? checkArrayOf(value, 'panes', checkPaneDrawing)
        ?? checkArray(value, 'textPanes')
        ?? checkString(value, 'themeFile')
        ?? checkNumber(value, 'themeChangedStates')
        ?? checkNumber(value, 'settingsOpen')
        ?? (value.tree === null || Array.isArray(value.tree) ? undefined : 'tree must be an array or null')
        ?? (value.variables === undefined || value.variables === null ? undefined : checkTrace(value.variables))
        ?? checkOptionalObject(value.evaluator)
        ?? (value.trace === undefined || value.trace === null ? undefined : checkTraceDrawing(value.trace))
        ?? checkOptionalObject(value.sequence)
        ?? checkOptionalObject(value.themePanel);
}

/** A command of a run, of which the page shows the outcome and the result. */
function checkCommand(value: unknown): string | undefined {
    return checkFields(value, record => checkString(record, 'outcome') ?? checkArray(record, 'result'));
}

function checkRun(value: unknown): string | undefined {
    return checkFields(value, record =>
        checkNumber(record, 'number')
        ?? checkBoolean(record, 'running')
        ?? checkArrayOf(record, 'commands', checkCommand)
        ?? checkStringArrayField(record, 'notes')
        ?? (record.title === undefined || typeof record.title === 'string' ? undefined : 'title must be a string')
        ?? (record.printed === undefined || typeof record.printed === 'string' ? undefined : 'printed must be a string'));
}

function checkRuns(data: unknown): string | undefined {
    return checkFields(data, record =>
        checkArrayOf(record, 'runs', checkRun)
        ?? (record.shownLink === undefined || typeof record.shownLink === 'string' ? undefined : 'shownLink must be a string'));
}

function checkExportSizes(data: unknown): string | undefined {
    return checkFields(data, record =>
        checkNumber(record, 'id')
        ?? checkNumber(record, 'pane')
        ?? checkNumber(record, 'pixelWidth')
        ?? checkNumber(record, 'pixelHeight')
        ?? checkString(record, 'width')
        ?? checkString(record, 'height')
        ?? checkNumber(record, 'ratio')
        ?? checkNumber(record, 'totalWidth')
        ?? checkNumber(record, 'totalHeight')
        ?? checkNumber(record, 'scale'));
}

function checkRenderPng(data: unknown): string | undefined {
    return checkFields(data, record =>
        checkNumber(record, 'id')
        ?? checkNumber(record, 'pane')
        ?? checkNumber(record, 'scale')
        ?? checkNumber(record, 'dpi')
        ?? checkString(record, 'file')
        ?? checkDrawing(record.drawing));
}

function checkInstanceToCopy(data: unknown): string | undefined {
    return checkFields(data, record => {
        if (record.error !== undefined)
            return checkString(record, 'error');
        const viewError = checkView(record.view);
        return checkString(record, 'xml')
            ?? checkString(record, 'imageStart')
            ?? (viewError === undefined ? undefined : 'view: ' + viewError);
    });
}

function checkCopiedInstanceOfRun(value: unknown): string | undefined {
    return checkFields(value, record =>
        checkString(record, 'link') ?? checkString(record, 'xml') ?? checkOptionalObject(record.variables));
}

function checkRunToCopy(data: unknown): string | undefined {
    return checkFields(data, record =>
        checkNumber(record, 'number') ?? checkArrayOf(record, 'instances', checkCopiedInstanceOfRun));
}

function checkExportDialogDone(data: unknown): string | undefined {
    return checkFields(data, record => checkBoolean(record, 'close'));
}

function checkExportDone(data: unknown): string | undefined {
    return checkFields(data, record => checkNumber(record, 'dpi'));
}

function checkModernTheme(data: unknown): string | undefined {
    return checkFields(data, record => checkBoolean(record, 'on'));
}

function checkPngPixels(data: unknown): string | undefined {
    return checkFields(data, record =>
        checkNumber(record, 'id')
        ?? checkNumber(record, 'pane')
        ?? checkNumber(record, 'scale')
        ?? checkNumber(record, 'dpi')
        ?? checkString(record, 'file')
        ?? checkString(record, 'pixels'));
}

function checkVizAction(data: unknown): string | undefined {
    return checkFields(data, record => {
        const error = checkNumber(record, 'id') ?? checkString(record, 'action');
        if (error)
            return error;
        if ((record.action as string).length === 0)
            return 'action must not be empty';
        if (record.action === 'mode' && typeof record.mode !== 'string')
            return 'mode must be a string';
        return undefined;
    });
}

const viewerEventKinds: ViewerEventKind[] = ['zoomToFit', 'zoomIn', 'zoomOut', 'move', 'drag', 'exit', 'popup', 'press', 'release'];

function checkViewerEvent(data: unknown): string | undefined {
    return checkFields(data, record => {
        const error = checkNumber(record, 'id')
            ?? checkNumber(record, 'pane')
            ?? checkString(record, 'kind')
            ?? checkNumber(record, 'x')
            ?? checkNumber(record, 'y')
            ?? checkNumber(record, 'viewportWidth')
            ?? checkNumber(record, 'viewportHeight');
        if (error)
            return error;
        return viewerEventKinds.includes(record.kind as ViewerEventKind) ? undefined : 'kind is not a viewer event';
    });
}

const fileMenuItems = ['open', 'close', 'closeAll', 'predicate', 'dot', 'xml'];
const themeMenuItems = ['load', 'save', 'saveAs', 'reset', 'magic'];

function checkFileMenu(data: unknown): string | undefined {
    return checkFields(data, record => {
        const error = checkNumber(record, 'id') ?? checkString(record, 'item');
        if (error)
            return error;
        return fileMenuItems.includes(record.item as string) ? undefined : 'item is not a file menu item';
    });
}

function checkThemeMenu(data: unknown): string | undefined {
    return checkFields(data, record => {
        const error = checkNumber(record, 'id')
            ?? checkString(record, 'item')
            ?? checkString(record, 'themeFile')
            ?? checkNumber(record, 'changedStates');
        if (error)
            return error;
        return themeMenuItems.includes(record.item as string) ? undefined : 'item is not a theme menu item';
    });
}

function checkImageChoice(data: unknown): string | undefined {
    return checkFields(data, record => {
        const error = checkNumber(record, 'id') ?? checkNumber(record, 'pane') ?? checkNumber(record, 'dpi');
        if (error)
            return error;
        if (record.kind === 'pdf')
            return undefined;
        if (record.kind !== 'png')
            return 'kind must be "png" or "pdf"';
        const scaleError = checkNumber(record, 'scale');
        if (scaleError)
            return scaleError;
        for (const key of ['widthInPixel', 'heightInPixel'])
            if (record[key] !== undefined && !isFiniteNumber(record[key]))
                return `${key} must be a finite number`;
        return undefined;
    });
}

function checkChangeViewFile(data: unknown): string | undefined {
    return checkFields(data, record => {
        const idError = checkNumber(record, 'id');
        if (idError)
            return idError;
        if (typeof record.sentence === 'string')
            return undefined;
        if (typeof record.part === 'string' && typeof record.whole === 'string')
            return undefined;
        return 'expected a sentence or a part and a whole';
    });
}

function checkSaveImages(data: unknown): string | undefined {
    return checkFields(data, record =>
        checkNumber(record, 'id')
        ?? checkString(record, 'imageStart')
        ?? checkStringArrayField(record, 'images'));
}

function checkCopyFailed(data: unknown): string | undefined {
    return checkFields(data, record =>
        checkNumber(record, 'id')
        ?? checkString(record, 'reason')
        ?? (record.text === undefined || typeof record.text === 'string' ? undefined : 'text must be a string'));
}

function checkNumberField(key: string): (data: unknown) => string | undefined {
    return data => checkFields(data, record => checkNumber(record, key));
}

function checkStringField(key: string): (data: unknown) => string | undefined {
    return data => checkFields(data, record => checkString(record, key));
}

const hostToWebviewValidators: Record<HostToWebviewMethod, (data: unknown) => string | undefined> = {
    measureTexts: checkTextsToMeasure,
    showViz: checkView,
    closeViz: checkEmptyObject,
    runs: checkRuns,
    showGraph: data => checkFields(data, record =>
        checkNumber(record, 'id') ?? checkNumber(record, 'pane') ?? checkDrawing(record)),
    exportDialog: checkExportSizes,
    exportDialogDone: checkExportDialogDone,
    exportDone: checkExportDone,
    modernTheme: checkModernTheme,
    renderPng: checkRenderPng,
    instanceToCopy: checkInstanceToCopy,
    runToCopy: checkRunToCopy
};

const webviewToHostValidators: Record<WebviewToHostMethod, (data: unknown) => string | undefined> = {
    ready: checkEmptyObject,
    measuredTexts: checkTextMeasures,
    pngPixels: checkPngPixels,
    vizAction: checkVizAction,
    viewerEvent: checkViewerEvent,
    closeGraph: checkInstanceId,
    themeMenu: checkThemeMenu,
    fileMenu: checkFileMenu,
    exportDialog: checkInstancePane,
    exportImage: checkImageChoice,
    modernTheme: checkModernTheme,
    openStepSource: checkInstanceId,
    copyInstance: checkInstanceId,
    copyRun: checkNumberField('number'),
    copyRunText: checkStringField('text'),
    openResult: checkStringField('link'),
    stopRun: checkEmptyObject,
    showProblems: checkEmptyObject,
    clearResults: checkEmptyObject,
    createViewFile: checkInstanceId,
    changeViewFile: checkChangeViewFile,
    saveImages: checkSaveImages,
    copyFailed: checkCopyFailed
};

function parseMessage<M extends string, T>(
    raw: unknown,
    validators: Record<M, (data: unknown) => string | undefined>,
    kind: string
): ParseResult<T> {
    if (!isRecord(raw))
        return fail(`${kind} message must be an object`);
    const { method, data } = raw;
    if (typeof method !== 'string')
        return fail(`${kind} message method must be a string`);
    const label = method.length > 80 ? method.slice(0, 77) + '...' : method;
    if (!Object.prototype.hasOwnProperty.call(validators, method))
        return fail(`unknown ${kind} method "${label}"`);
    const error = validators[method as M](data);
    if (error)
        return fail(`invalid "${label}" message: ${error}`);
    return { ok: true, message: raw as unknown as T };
}

/** Checks a message that the page sends before the extension uses its method and data. */
export function parseWebviewToHostMessage(raw: unknown): ParseResult<WebviewToHostMessage> {
    return parseMessage<WebviewToHostMethod, WebviewToHostMessage>(raw, webviewToHostValidators, 'webview');
}

/** Checks a message that the extension sends before the page uses its method and data. */
export function parseHostToWebviewMessage(raw: unknown): ParseResult<HostToWebviewMessage> {
    return parseMessage<HostToWebviewMethod, HostToWebviewMessage>(raw, hostToWebviewValidators, 'host');
}
