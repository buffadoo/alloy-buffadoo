import { elementById, targetOf } from "./Elements";
import { EvaluatorPanel } from "./EvaluatorPanel";
import { ExportDialog, type ExportSizes } from "./ExportDialog";
import type { Extension } from "./Extension";
import { GraphFilters } from "./GraphFilters";
import { GraphLinks } from "./GraphLinks";
import { GraphMenu } from "./GraphMenu";
import { InstanceMenu } from "./InstanceMenu";
import { JavaPanes } from "./JavaPanes";
import { JavaStates } from "./JavaStates";
import { isModern } from "./Look";
import { MenuBar } from "./MenuBar";
import { hideMenus } from "./Menus";
import { ModernToolbar } from "./ModernToolbar";
import { PaneTitles } from "./PaneTitles";
import { type ImageToDraw, pngPixels } from "./PngImage";
import { ProjectionMenus } from "./ProjectionMenus";
import { RunResults } from "./RunResults";
import { ShownInstance } from "./ShownInstance";
import { StateGraphs } from "./StateGraphs";
import { StepChanges } from "./StepChanges";
import { StepPredicates } from "./StepPredicates";
import { StepsColumn } from "./StepsColumn";
import { type TextsToMeasure, measure } from "./TextMeasures";
import { TextViews } from "./TextViews";
import { ThemePanel } from "./ThemePanel";
import { Toolbar } from "./Toolbar";
import { TraceOverview } from "./TraceOverview";
import { lastStateOf } from "./TraceSteps";
import { TypePanels } from "./TypePanels";
import { type OpenedParts, VariableTree } from "./VariableTree";
import type { Drawing, View } from "./View";
import { VizCards } from "./VizCards";
import { WindowMenu } from "./WindowMenu";

/** The data of the messages that the extension sends, by method. */
interface PageMessages {
    measureTexts: TextsToMeasure;
    showViz: View;
    closeViz: object;
    runs: Parameters<RunResults["show"]>[0];
    showGraph: Drawing & { id: number, pane: number };
    exportDialog: ExportSizes;
    exportDialogDone: { close: boolean };
    exportDone: { dpi: number };
    modernTheme: { on: boolean };
    renderPng: ImageToDraw;
}

/**
 * The visualizer of the C++ language server, which keeps the state of
 * Java's VizGUI. The server sends the texts it needs measured
 * ("measureTexts"); the webview measures them with the font of Java's
 * Artist, Lucida Grande 12, and the digits of the trace overview with
 * the font of a Swing panel, Lucida Grande 13, and sends the bounds
 * back. The server then sends what VizGUI shows ("showViz"): the
 * toolbar, the trace overview, the graph of each state pane as the
 * calls with which Java's Artist draws it, and the atom choices of
 * the projected types. The user's actions and the mouse events of the
 * panes go to the server; after a mouse event the server sends the new
 * drawing of the pane ("showGraph") when Java repaints it.
 */
export class Visualizer {
    private readonly window = elementById("window");
    private readonly toolbarElement = elementById("toolbar");
    private readonly modernItem = elementById("modernItem");
    private readonly instance: ShownInstance;
    private readonly cards = new VizCards(elementById("cards"));
    private readonly results: RunResults;
    private readonly panes: JavaPanes;
    private readonly filters: GraphFilters;
    private readonly overview: TraceOverview;
    private readonly typePanels: TypePanels;
    private readonly toolbar: Toolbar;
    private readonly modernToolbar: ModernToolbar;
    private readonly instanceMenu: InstanceMenu;
    private readonly windowMenu: WindowMenu;
    private readonly stepChanges: StepChanges;
    private readonly steps: StepsColumn;
    private readonly titles: PaneTitles;
    private readonly stateGraphs: StateGraphs;
    private readonly textViews: TextViews;
    private readonly themePanel: ThemePanel;
    private readonly evaluatorPanel: EvaluatorPanel;
    private readonly exportDialog: ExportDialog;

    private readonly messageActions: { [Method in keyof PageMessages]: (data: PageMessages[Method]) => void } = {
        measureTexts: texts => this.extension.post("measuredTexts", measure(texts)),
        showViz: view => this.show(view),
        closeViz: () => this.showNoInstance(),
        runs: runs => this.results.show(runs),
        showGraph: drawing => this.showDrawing(drawing),
        exportDialog: sizes => this.exportDialog.open(sizes),
        // The dialog closes when the user chose a file, and stays
        // open after a refused size or resolution.
        exportDialogDone: ({ close }) => { if (close) this.exportDialog.close(); },
        exportDone: ({ dpi }) => this.exportDialog.keepResolution(dpi),
        modernTheme: ({ on }) => { if (on !== isModern()) this.setModern(on); },
        renderPng: image => this.extension.post("pngPixels", pngPixels(image))
    };

    constructor(private readonly extension: Extension) {
        const instance = this.instance = new ShownInstance(extension), openedParts: OpenedParts = new Map();
        const tree = new VariableTree(openedParts), predicates = new StepPredicates(), projectionMenus = new ProjectionMenus(instance);
        this.results = new RunResults(elementById("results"), (method, data) => extension.post(method, data));
        this.panes = new JavaPanes(instance, extension);
        this.filters = new GraphFilters(extension, this.cards, () => this.showAgain());
        this.overview = new TraceOverview(instance);
        this.typePanels = new TypePanels(instance);
        this.toolbar = new Toolbar(instance, projectionMenus);
        this.modernToolbar = new ModernToolbar(instance, this.toolbar, projectionMenus);
        this.instanceMenu = new InstanceMenu(instance);
        this.windowMenu = new WindowMenu(instance);
        this.stepChanges = new StepChanges(instance, openedParts);
        this.steps = new StepsColumn(instance, this.cards, new GraphLinks(instance, this.cards), this.stepChanges, openedParts,
            new JavaStates(instance, tree, this.stepChanges, predicates));
        this.titles = new PaneTitles(this.panes, predicates);
        predicates.onFold = () => this.titles.show(instance.trace, instance.view!.panes.length);
        this.stateGraphs = new StateGraphs(tree);
        this.textViews = new TextViews(instance);
        this.themePanel = new ThemePanel(instance);
        this.evaluatorPanel = new EvaluatorPanel(instance);
        this.exportDialog = new ExportDialog(extension);
        new GraphMenu(instance, this.panes, this.cards, this.filters);
        new MenuBar(instance);
    }

    /** Starts to show what the extension sends, and tells it that the page is ready. */
    start(): void {
        window.addEventListener("message", ({ data: { method, data } }: MessageEvent<{ method: keyof PageMessages, data: never }>) =>
            this.messageActions[method]?.(data));
        window.addEventListener("keydown", ev => this.pressKey(ev));
        this.modernItem.addEventListener("click", () => {
            this.setModern(!isModern());
            this.extension.post("modernTheme", { on: isModern() });
        });
        this.setModern(isModern());
        this.extension.post("ready");
    }

    private show(view: View): void {
        const isGraph = view.mode === "viz", { variables: trace, panes } = view;
        this.instance.replace(view);
        this.window.classList.remove("empty");
        if (isModern())
            this.modernToolbar.show(view);
        else
            this.toolbar.show(view.toolbar, view.projection);
        this.instanceMenu.show(view.instanceMenu);
        this.windowMenu.show(view.windowMenu);
        elementById("zoom").classList.toggle("on", isGraph);
        this.panes.setVisible(isGraph);
        this.textViews.setVisible(!isGraph);
        this.panes.makePanes(panes.length);
        this.titles.show(isGraph ? trace : null, panes.length);
        this.showGraphs(view, isGraph);
        this.steps.show(trace);
        this.typePanels.show(isGraph ? view.typePanels : []);
        this.textViews.show(view);
        if (isModern() && !isGraph)
            this.titles.show(trace, this.textViews.count);
        this.themePanel.show(view.settingsOpen === 1 ? view.themePanel : null);
        this.evaluatorPanel.show(view.evaluator);
        this.overview.draw();
    }

    private showGraphs(view: View, isGraph: boolean): void {
        elementById("cards").classList.toggle("on", isModern() && isGraph);
        if (!isModern())
            view.panes.forEach((drawing, i) => this.panes.show(i, drawing));
        else if (isGraph)
            this.cards.show(this.filters.apply(this.stateGraphs.of(view)), this.stepChanges.forGraphs(view.variables));
        this.filters.showRules(isModern() && isGraph ? view : null);
    }

    private showAgain(): void {
        if (this.instance.view)
            this.show(this.instance.view);
    }

    // Leaves only the results after the last instance is closed.
    private showNoInstance(): void {
        hideMenus();
        this.instance.view = null;
        this.window.classList.add("empty");
    }

    private showDrawing(drawing: PageMessages["showGraph"]): void {
        const { view } = this.instance;
        if (drawing.id !== view?.id || !this.panes.at(drawing.pane))
            return;
        view.panes[drawing.pane] = drawing;
        this.panes.showAgain(drawing.pane, drawing);
    }

    private setModern(isOn: boolean): void {
        document.body.classList.toggle("modern", isOn);
        // The modern toolbar is above the trace too.
        if (isOn)
            elementById("main").before(this.toolbarElement);
        else
            elementById("right").prepend(this.toolbarElement);
        this.modernItem.textContent = (isOn ? "\u2713 " : "") + "Modern Theme";
        hideMenus();
        this.showAgain();
    }

    // Up and Down walk through the instances of the results. Left and Right
    // walk through the steps, and Home and End go to the first and the last one.
    private pressKey(event: KeyboardEvent): void {
        const target = targetOf(event), hasModifier = event.altKey || event.ctrlKey || event.metaKey || event.shiftKey;
        const isInput = ["INPUT", "SELECT", "TEXTAREA"].includes(target.tagName) || (target as HTMLElement).isContentEditable;
        if (isInput || hasModifier)
            return;
        if (event.key === "ArrowUp" || event.key === "ArrowDown") {
            event.preventDefault();
            this.results.openNeighbour(event.key === "ArrowUp" ? -1 : 1);
            return;
        }
        const { trace } = this.instance;
        if (!trace)
            return;
        const { before } = trace, last = lastStateOf(trace);
        const steps: { [key: string]: number | undefined } = { ArrowLeft: before - 1, ArrowRight: before + 1, Home: 0, End: last };
        const wanted = steps[event.key];
        if (wanted === undefined)
            return;
        event.preventDefault();
        const step = Math.max(0, Math.min(last, wanted));
        if (step !== before)
            this.instance.showStep(step);
    }
}
