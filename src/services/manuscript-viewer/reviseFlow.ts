import * as vscode from "vscode"

import type { AnnotationStore } from "../manuscript-annotations/AnnotationStore"

import { buildRevisePrompt } from "./buildRevisePrompt"

export interface BuildReviseBriefParams {
	document: vscode.TextDocument
	store: AnnotationStore
	componentName: string
	annotationIds: string[]
	instructions?: string
}

/**
 * Load the selected open annotations and compile them into a revise handoff
 * brief. The brief is composed into the Desk's chat rail (editable, writer
 * sends it themselves) rather than dispatched as a task directly — the single
 * delegation grammar (planning/2026-07-10-user-experience-vision.md §5.2/§7).
 */
export async function buildReviseBrief(
	params: BuildReviseBriefParams,
): Promise<{ brief: string; annotationIds: string[] }> {
	const { document, store, componentName, annotationIds, instructions } = params

	const idSet = new Set(annotationIds)
	const file = await store.load()
	const annotations = file.annotations.filter((a) => idSet.has(a.id) && a.status === "open")

	if (annotations.length === 0) {
		throw new Error("No open annotations to send.")
	}

	const relPath = vscode.workspace.asRelativePath(document.uri, false)
	const brief = buildRevisePrompt(componentName, relPath, annotations, instructions)

	return { brief, annotationIds: annotations.map((a) => a.id) }
}
