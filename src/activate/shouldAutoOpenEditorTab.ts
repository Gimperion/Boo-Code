import type { WorkspaceState } from "../services/boo-workspace"

/**
 * Decide whether activation should auto-open the Boo Code chat in an editor
 * tab. Kept pure so the policy is unit-testable without the extension host:
 * only when the writer's defaultView setting says "editor", the workspace is a
 * Boo workspace, and no tab panel is already open.
 */
export function shouldAutoOpenEditorTab(
	defaultView: string | undefined,
	workspaceState: WorkspaceState,
	hasTabPanel: boolean,
): boolean {
	return defaultView === "editor" && workspaceState === "boo-workspace" && !hasTabPanel
}
