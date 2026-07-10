import * as vscode from "vscode"

import { ManuscriptEditorProvider } from "./ManuscriptEditorProvider"

const MANUSCRIPT_GLOB = "components/*/main.md"

/**
 * Make the manuscript viewer the default editor for components/*\/main.md in
 * this workspace. The custom editor is contributed with priority "option" so
 * it never hijacks main.md files in non-Boo repos; instead this workspace-level
 * association is written exactly when we know the workspace is a Boo workspace
 * (on detection and on init). Existing associations for the glob — including a
 * writer's deliberate removal via `"default"` — are never overwritten.
 */
export async function ensureManuscriptEditorAssociation(): Promise<void> {
	const config = vscode.workspace.getConfiguration("workbench")
	const associations = config.get<Record<string, string>>("editorAssociations") ?? {}

	if (MANUSCRIPT_GLOB in associations) {
		return
	}

	try {
		await config.update(
			"editorAssociations",
			{ ...associations, [MANUSCRIPT_GLOB]: ManuscriptEditorProvider.viewType },
			vscode.ConfigurationTarget.Workspace,
		)
	} catch (error) {
		console.warn("[ManuscriptViewer] Failed to write workbench.editorAssociations:", error)
	}
}
