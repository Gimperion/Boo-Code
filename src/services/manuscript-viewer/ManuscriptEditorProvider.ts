import * as path from "path"

import * as vscode from "vscode"

import { AnnotationStore, getAnnotationsPathForManuscript } from "../manuscript-annotations/AnnotationStore"
import { reanchorAnnotations } from "../manuscript-annotations/anchoring"
import type { ManuscriptHostMessage, ManuscriptWebviewMessage } from "../../shared/manuscriptViewerMessages"

import { getManuscriptHtml } from "./getManuscriptHtml"
import { dispatchRevise } from "./reviseFlow"

const DOC_CHANGE_DEBOUNCE_MS = 300

/**
 * Custom editor that renders a Boo component's main.md as annotatable prose.
 * Review-only: prose edits happen in the text editor or via the revise agent;
 * this surface reads the document and reads/writes the annotations sidecar.
 */
export class ManuscriptEditorProvider implements vscode.CustomTextEditorProvider {
	public static readonly viewType = "boo-code.manuscriptViewer"

	public static register(context: vscode.ExtensionContext): vscode.Disposable {
		return vscode.window.registerCustomEditorProvider(
			ManuscriptEditorProvider.viewType,
			new ManuscriptEditorProvider(context),
			{
				webviewOptions: { retainContextWhenHidden: true },
				supportsMultipleEditorsPerDocument: false,
			},
		)
	}

	constructor(private readonly context: vscode.ExtensionContext) {}

	public async resolveCustomTextEditor(
		document: vscode.TextDocument,
		webviewPanel: vscode.WebviewPanel,
		_token: vscode.CancellationToken,
	): Promise<void> {
		const sidecarPath = getAnnotationsPathForManuscript(document.uri.fsPath)
		const store = new AnnotationStore(sidecarPath)
		const componentName = path.basename(path.dirname(document.uri.fsPath))

		webviewPanel.webview.options = {
			enableScripts: true,
			localResourceRoots: [this.context.extensionUri],
		}
		webviewPanel.webview.html = getManuscriptHtml(
			webviewPanel.webview,
			this.context.extensionUri,
			this.context.extensionMode,
		)

		const postMessage = (message: ManuscriptHostMessage) => webviewPanel.webview.postMessage(message)

		const postState = async () => {
			const file = await store.load()
			postMessage({
				type: "manuscriptState",
				text: document.getText(),
				annotations: reanchorAnnotations(document.getText(), file.annotations),
				componentName,
			})
		}

		let refreshTimer: NodeJS.Timeout | undefined
		const scheduleRefresh = () => {
			if (refreshTimer) {
				clearTimeout(refreshTimer)
			}
			refreshTimer = setTimeout(() => void postState(), DOC_CHANGE_DEBOUNCE_MS)
		}

		const docChangeSubscription = vscode.workspace.onDidChangeTextDocument((event) => {
			if (event.document.uri.toString() === document.uri.toString()) {
				scheduleRefresh()
			}
		})

		// External changes to the sidecar (git checkout, another window, an agent).
		const sidecarWatcher = vscode.workspace.createFileSystemWatcher(
			new vscode.RelativePattern(path.dirname(sidecarPath), path.basename(sidecarPath)),
		)
		sidecarWatcher.onDidChange(scheduleRefresh)
		sidecarWatcher.onDidCreate(scheduleRefresh)
		sidecarWatcher.onDidDelete(scheduleRefresh)

		const messageSubscription = webviewPanel.webview.onDidReceiveMessage(
			async (message: ManuscriptWebviewMessage) => {
				switch (message.type) {
					case "ready":
						await postState()
						break
					case "saveAnnotation":
						await store.upsert(message.annotation)
						await postState()
						break
					case "deleteAnnotation":
						await store.delete(message.id)
						await postState()
						break
					case "clearSent":
						await store.clearSent()
						await postState()
						break
					case "openRaw":
						await vscode.commands.executeCommand(
							"vscode.openWith",
							document.uri,
							"default",
							webviewPanel.viewColumn,
						)
						break
					case "revise":
						try {
							const taskId = await dispatchRevise({
								document,
								store,
								componentName,
								annotationIds: message.annotationIds,
								instructions: message.instructions,
							})
							postMessage({ type: "reviseStarted", taskId })
							await postState()
						} catch (error) {
							const errorMessage = error instanceof Error ? error.message : String(error)
							postMessage({ type: "reviseError", message: errorMessage })
							vscode.window.showErrorMessage(`Boo Code: revise failed — ${errorMessage}`)
						}
						break
				}
			},
		)

		webviewPanel.onDidDispose(() => {
			if (refreshTimer) {
				clearTimeout(refreshTimer)
			}
			docChangeSubscription.dispose()
			sidecarWatcher.dispose()
			messageSubscription.dispose()
		})
	}
}
