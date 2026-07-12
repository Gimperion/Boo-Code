import * as vscode from "vscode"

import type { ManuscriptWebviewMessage } from "../../shared/manuscriptViewerMessages"

import { DocumentSession } from "./DocumentSession"
import { getManuscriptHtml } from "./getManuscriptHtml"

/**
 * Custom editor that renders a Boo component's main.md as annotatable prose.
 * Review-only: prose edits happen in the text editor or via the revise agent;
 * this surface reads the document and reads/writes the annotations sidecar.
 * All per-document behavior lives in DocumentSession (shared with the Desk).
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
		webviewPanel.webview.options = {
			enableScripts: true,
			localResourceRoots: [this.context.extensionUri],
		}
		webviewPanel.webview.html = getManuscriptHtml(
			webviewPanel.webview,
			this.context.extensionUri,
			this.context.extensionMode,
		)

		const session = new DocumentSession({
			document,
			postMessage: (message) => webviewPanel.webview.postMessage(message),
			openRaw: async () => {
				await vscode.commands.executeCommand(
					"vscode.openWith",
					document.uri,
					"default",
					webviewPanel.viewColumn,
				)
			},
		})

		const messageSubscription = webviewPanel.webview.onDidReceiveMessage((message: ManuscriptWebviewMessage) =>
			session.handleMessage(message),
		)

		webviewPanel.onDidDispose(() => {
			messageSubscription.dispose()
			session.dispose()
		})
	}
}
