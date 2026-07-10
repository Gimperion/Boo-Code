import * as vscode from "vscode"

import { ClineProvider } from "../../core/webview/ClineProvider"
import type { AnnotationStore } from "../manuscript-annotations/AnnotationStore"

import { buildRevisePrompt } from "./buildRevisePrompt"

export const REVISE_MODE_SLUG = "revise"

export interface DispatchReviseParams {
	document: vscode.TextDocument
	store: AnnotationStore
	componentName: string
	annotationIds: string[]
	instructions?: string
}

/**
 * Package the selected annotations into a revise handoff brief and start a
 * top-level task in the `revise` mode. Marks the annotations "sent" once the
 * task exists. Returns the new task's id.
 */
export async function dispatchRevise(params: DispatchReviseParams): Promise<string> {
	const { document, store, componentName, annotationIds, instructions } = params

	const idSet = new Set(annotationIds)
	const file = await store.load()
	const annotations = file.annotations.filter((a) => idSet.has(a.id) && a.status === "open")

	if (annotations.length === 0) {
		throw new Error("No open annotations to send.")
	}

	const provider = await ClineProvider.getInstance()
	if (!provider) {
		throw new Error("Boo Code chat view is not available.")
	}

	const relPath = vscode.workspace.asRelativePath(document.uri, false)
	const prompt = buildRevisePrompt(componentName, relPath, annotations, instructions)

	// Mode switch must precede createTask so the task's system prompt is built
	// for the revise agent (same ordering delegateParentAndOpenChild uses).
	await provider.handleModeSwitch(REVISE_MODE_SLUG)
	await provider.applyModeModelOverride(REVISE_MODE_SLUG)

	const task = await provider.createTask(prompt)
	if (!task) {
		throw new Error("Failed to start the revise task.")
	}

	await store.markSent(
		annotations.map((a) => a.id),
		task.taskId,
	)

	return task.taskId
}
