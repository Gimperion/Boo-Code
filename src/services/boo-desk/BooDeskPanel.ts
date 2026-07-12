import * as path from "path"

import * as vscode from "vscode"

import { ClineProvider } from "../../core/webview/ClineProvider"
import { ContextProxy } from "../../core/config/ContextProxy"
import { MdmService } from "../mdm/MdmService"
import type { DeskHostEnvelope, DeskNavItem, DeskWebviewEnvelope } from "../../shared/booDeskMessages"
import type { ManuscriptHostMessage } from "../../shared/manuscriptViewerMessages"
import { DocumentSession } from "../manuscript-viewer/DocumentSession"
import { getBooAppHtml } from "../manuscript-viewer/getManuscriptHtml"

import { buildNavItems, findResumePointer } from "./deskNav"

const NAV_REFRESH_DEBOUNCE_MS = 500

/**
 * The Desk — the unified writing workspace: one editor-area webview panel
 * with a navigator, a manuscript-rendered document region, and a
 * conversation rail hosting the full chat app.
 *
 * The panel's single message channel carries the chat protocol un-enveloped
 * (ClineProvider attaches to this panel exactly as it does to the popout tab)
 * plus Desk doc/nav traffic wrapped in `type: "booDesk"` envelopes — the chat
 * handler's default case ignores those, and this class ignores everything else.
 */
export class BooDeskPanel {
	public static readonly viewType = "boo-code.desk"
	private static current: BooDeskPanel | undefined

	private session: DocumentSession | undefined
	private navItems: DeskNavItem[] = []
	private activeId: string | undefined
	private navRefreshTimer: NodeJS.Timeout | undefined
	private readonly disposables: vscode.Disposable[] = []

	public static async createOrShow(
		context: vscode.ExtensionContext,
		outputChannel: vscode.OutputChannel,
	): Promise<BooDeskPanel | undefined> {
		if (BooDeskPanel.current) {
			BooDeskPanel.current.panel.reveal(undefined, true)
			return BooDeskPanel.current
		}

		const hasVisibleEditors = vscode.window.visibleTextEditors.length > 0
		const lastCol = Math.max(...vscode.window.visibleTextEditors.map((editor) => editor.viewColumn || 0), 0)
		const targetCol = hasVisibleEditors ? Math.max(lastCol + 1, 1) : vscode.ViewColumn.One

		const panel = vscode.window.createWebviewPanel(
			BooDeskPanel.viewType,
			"Boo — Desk",
			{ viewColumn: targetCol, preserveFocus: true },
			{
				enableScripts: true,
				retainContextWhenHidden: true,
				localResourceRoots: [context.extensionUri],
			},
		)
		panel.iconPath = {
			light: vscode.Uri.joinPath(context.extensionUri, "assets", "icons", "panel_light.png"),
			dark: vscode.Uri.joinPath(context.extensionUri, "assets", "icons", "panel_dark.png"),
		}

		const desk = await BooDeskPanel.attach(panel, context, outputChannel)

		// Lock the group so opening files from the explorer doesn't cover the Desk.
		await vscode.commands.executeCommand("workbench.action.lockEditorGroup")

		return desk
	}

	/** Re-attach to a panel VS Code restored on window reload. */
	public static async revive(
		panel: vscode.WebviewPanel,
		context: vscode.ExtensionContext,
		outputChannel: vscode.OutputChannel,
	): Promise<void> {
		if (BooDeskPanel.current) {
			panel.dispose()
			return
		}
		await BooDeskPanel.attach(panel, context, outputChannel)
	}

	private static async attach(
		panel: vscode.WebviewPanel,
		context: vscode.ExtensionContext,
		outputChannel: vscode.OutputChannel,
	): Promise<BooDeskPanel> {
		const contextProxy = await ContextProxy.getInstance(context)

		let mdmService: MdmService | undefined
		try {
			mdmService = MdmService.getInstance()
		} catch {
			mdmService = undefined
		}

		const chatProvider = new ClineProvider(context, outputChannel, "editor", contextProxy, mdmService)
		// resolveWebviewView installs the chat message listener and sets the
		// default (chat) HTML shell; swap the shell to the desk app afterwards —
		// same bundle, routed by data-boo-app. The listener survives the swap.
		await chatProvider.resolveWebviewView(panel)
		panel.webview.html = getBooAppHtml(panel.webview, context.extensionUri, context.extensionMode, "desk", "Desk")

		const desk = new BooDeskPanel(panel, context)
		BooDeskPanel.current = desk
		return desk
	}

	private constructor(
		private readonly panel: vscode.WebviewPanel,
		private readonly context: vscode.ExtensionContext,
	) {
		panel.webview.onDidReceiveMessage((message: unknown) => void this.onMessage(message))

		// The navigator mirrors on-disk state (fidelity frontmatter, gap markers,
		// annotation sidecars) — refresh it when any of those change under us.
		const navWatcher = vscode.workspace.createFileSystemWatcher("**/{*.md,annotations.json}")
		navWatcher.onDidChange(() => this.scheduleNavRefresh())
		navWatcher.onDidCreate(() => this.scheduleNavRefresh())
		navWatcher.onDidDelete(() => this.scheduleNavRefresh())
		this.disposables.push(navWatcher)

		panel.onDidDispose(() => {
			if (this.navRefreshTimer) {
				clearTimeout(this.navRefreshTimer)
			}
			for (const disposable of this.disposables) {
				disposable.dispose()
			}
			this.disposables.length = 0
			this.session?.dispose()
			this.session = undefined
			if (BooDeskPanel.current === this) {
				BooDeskPanel.current = undefined
			}
		})
	}

	private scheduleNavRefresh(): void {
		if (this.navRefreshTimer) {
			clearTimeout(this.navRefreshTimer)
		}
		this.navRefreshTimer = setTimeout(() => void this.refreshNav(), NAV_REFRESH_DEBOUNCE_MS)
	}

	private get workspaceRoot(): string | undefined {
		return vscode.workspace.workspaceFolders?.[0]?.uri.fsPath
	}

	private async onMessage(message: unknown): Promise<void> {
		const envelope = message as DeskWebviewEnvelope
		if (!envelope || envelope.type !== "booDesk") {
			return
		}
		if (envelope.channel === "nav") {
			switch (envelope.payload.type) {
				case "ready":
					await this.refreshNav()
					await this.session?.postState()
					break
				case "openDocument":
					await this.openDocument(envelope.payload.id)
					break
				case "composeIntent":
					await this.composeIntent(envelope.payload.text)
					break
			}
		} else if (envelope.channel === "doc") {
			await this.session?.handleMessage(envelope.payload)
		}
	}

	private postEnvelope(envelope: DeskHostEnvelope): void {
		void this.panel.webview.postMessage(envelope)
	}

	private async refreshNav(): Promise<void> {
		const root = this.workspaceRoot
		if (!root) {
			return
		}
		this.navItems = await buildNavItems(root)
		const resume = await findResumePointer(root, this.navItems)
		this.postEnvelope({
			type: "booDesk",
			channel: "nav",
			payload: { type: "navState", items: this.navItems, activeId: this.activeId, resume },
		})
	}

	/**
	 * A Home / navigator action button pre-composed a concierge intent — drop
	 * it into the chat rail's input (editable before send, per the vision doc)
	 * using the chat protocol the rail's ChatView already handles.
	 */
	private async composeIntent(text: string): Promise<void> {
		await this.panel.webview.postMessage({ type: "invoke", invoke: "setChatBoxMessage", text })
		await this.panel.webview.postMessage({ type: "action", action: "focusInput" })
	}

	/**
	 * Focus the Desk at the document with the given absolute file path (the
	 * "Open in Boo" command's entry point — the explorer/editor context menu
	 * knows a path, not a nav id).
	 */
	public async openDocumentByPath(filePath: string): Promise<void> {
		const root = this.workspaceRoot
		if (!root) {
			return
		}
		if (this.navItems.length === 0) {
			await this.refreshNav()
		}
		const id = path.relative(root, filePath)
		const item = this.navItems.find((navItem) => navItem.id === id)
		if (!item) {
			vscode.window.showWarningMessage("Boo Code: this file isn't part of the Desk's navigator yet.")
			return
		}
		await this.openDocument(id)
	}

	private async openDocument(id: string): Promise<void> {
		const root = this.workspaceRoot
		const item = this.navItems.find((navItem) => navItem.id === id)
		if (!root || !item || item.missing) {
			return
		}

		this.session?.dispose()
		this.session = undefined

		// A component's outline row is labeled just "Outline"; qualify the
		// document header with the component it belongs to.
		const parent = item.parentId ? this.navItems.find((navItem) => navItem.id === item.parentId) : undefined
		const displayName = parent ? `${parent.label} — ${item.label}` : item.label

		const document = await vscode.workspace.openTextDocument(path.join(root, item.id))
		this.session = new DocumentSession({
			document,
			displayName,
			postMessage: (docMessage: ManuscriptHostMessage) =>
				this.postEnvelope({ type: "booDesk", channel: "doc", payload: docMessage }),
			openRaw: async () => {
				await vscode.window.showTextDocument(document, { viewColumn: vscode.ViewColumn.Beside, preview: false })
			},
			// Single delegation grammar: compose the brief into the rail
			// (editable, writer sends it themselves) instead of dispatching a
			// task directly — same mechanism Home action buttons use.
			composeRevise: (brief) => this.composeIntent(brief),
		})

		this.activeId = id
		await this.refreshNav()
		await this.session.postState()
	}
}

/** Restores the Desk when VS Code reopens a window that had one. */
export function registerDeskSerializer(
	context: vscode.ExtensionContext,
	outputChannel: vscode.OutputChannel,
): vscode.Disposable {
	return vscode.window.registerWebviewPanelSerializer(BooDeskPanel.viewType, {
		deserializeWebviewPanel: async (panel: vscode.WebviewPanel) => {
			await BooDeskPanel.revive(panel, context, outputChannel)
		},
	})
}
