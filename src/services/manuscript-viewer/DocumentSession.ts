import * as path from "path"

import * as vscode from "vscode"

import { AnnotationStore, getAnnotationsPathForManuscript } from "../manuscript-annotations/AnnotationStore"
import { reanchorAnnotations } from "../manuscript-annotations/anchoring"
import type { ManuscriptHostMessage, ManuscriptWebviewMessage } from "../../shared/manuscriptViewerMessages"

import { buildReviseBrief } from "./reviseFlow"

const DOC_CHANGE_DEBOUNCE_MS = 300

export interface DocumentSessionOptions {
	document: vscode.TextDocument
	/** Delivers host messages to whichever webview hosts this document. */
	postMessage: (message: ManuscriptHostMessage) => void
	/** Opens the document as raw text (the host surface decides where). */
	openRaw: () => Promise<void>
	/** Header label; defaults to the document's parent folder name. */
	displayName?: string
	/**
	 * "revise" requests are handed back to the host as a composed brief (the
	 * single delegation grammar — brief composed, writer edits and sends it
	 * themselves) rather than dispatched directly as a task.
	 */
	composeRevise: (brief: string) => Promise<void>
}

/**
 * Per-document state behind a manuscript-rendered view: the annotations
 * sidecar, re-anchoring against the live document text, refresh debouncing,
 * and the doc-scoped message protocol. Owns no webview — driven by the Desk
 * panel through `handleMessage` and a `postMessage` callback.
 */
export class DocumentSession {
	public readonly document: vscode.TextDocument
	private readonly store: AnnotationStore
	private readonly componentName: string
	private readonly postMessage: (message: ManuscriptHostMessage) => void
	private readonly openRaw: () => Promise<void>
	private readonly composeRevise: (brief: string) => Promise<void>

	private refreshTimer: NodeJS.Timeout | undefined
	private readonly disposables: vscode.Disposable[] = []

	constructor(options: DocumentSessionOptions) {
		this.document = options.document
		this.postMessage = options.postMessage
		this.openRaw = options.openRaw
		this.composeRevise = options.composeRevise

		const sidecarPath = getAnnotationsPathForManuscript(this.document.uri.fsPath)
		this.store = new AnnotationStore(sidecarPath)
		this.componentName = options.displayName ?? path.basename(path.dirname(this.document.uri.fsPath))

		this.disposables.push(
			vscode.workspace.onDidChangeTextDocument((event) => {
				if (event.document.uri.toString() === this.document.uri.toString()) {
					this.scheduleRefresh()
				}
			}),
		)

		// External changes to the sidecar (git checkout, another window, an agent).
		const sidecarWatcher = vscode.workspace.createFileSystemWatcher(
			new vscode.RelativePattern(path.dirname(sidecarPath), path.basename(sidecarPath)),
		)
		sidecarWatcher.onDidChange(() => this.scheduleRefresh())
		sidecarWatcher.onDidCreate(() => this.scheduleRefresh())
		sidecarWatcher.onDidDelete(() => this.scheduleRefresh())
		this.disposables.push(sidecarWatcher)
	}

	public async postState(): Promise<void> {
		const file = await this.store.load()
		this.postMessage({
			type: "manuscriptState",
			text: this.document.getText(),
			annotations: reanchorAnnotations(this.document.getText(), file.annotations),
			componentName: this.componentName,
		})
	}

	private scheduleRefresh(): void {
		if (this.refreshTimer) {
			clearTimeout(this.refreshTimer)
		}
		this.refreshTimer = setTimeout(() => void this.postState(), DOC_CHANGE_DEBOUNCE_MS)
	}

	public async handleMessage(message: ManuscriptWebviewMessage): Promise<void> {
		switch (message.type) {
			case "ready":
				await this.postState()
				break
			case "saveAnnotation":
				await this.store.upsert(message.annotation)
				await this.postState()
				break
			case "deleteAnnotation":
				await this.store.delete(message.id)
				await this.postState()
				break
			case "clearSent":
				await this.store.clearSent()
				await this.postState()
				break
			case "openRaw":
				await this.openRaw()
				break
			case "revise":
				try {
					const { brief } = await buildReviseBrief({
						document: this.document,
						store: this.store,
						componentName: this.componentName,
						annotationIds: message.annotationIds,
						instructions: message.instructions,
					})
					await this.composeRevise(brief)
					this.postMessage({ type: "reviseComposed" })
				} catch (error) {
					const errorMessage = error instanceof Error ? error.message : String(error)
					this.postMessage({ type: "reviseError", message: errorMessage })
					vscode.window.showErrorMessage(`Boo Code: revise failed — ${errorMessage}`)
				}
				break
		}
	}

	public dispose(): void {
		if (this.refreshTimer) {
			clearTimeout(this.refreshTimer)
		}
		for (const disposable of this.disposables) {
			disposable.dispose()
		}
		this.disposables.length = 0
	}
}
