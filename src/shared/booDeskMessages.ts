import type { ManuscriptHostMessage, ManuscriptWebviewMessage } from "./manuscriptViewerMessages"

/**
 * Message protocol for the Desk panel (the unified writing workspace).
 *
 * The Desk's single webview channel carries two message families: the chat
 * protocol (ExtensionMessage/WebviewMessage, unchanged and un-enveloped, so
 * ClineProvider and the chat app work exactly as they do in the sidebar) and
 * the Desk's own document/navigation traffic, which is wrapped in a
 * `type: "booDesk"` envelope so neither side's handlers collide.
 */

export type DeskNavItemKind = "foundation" | "outline" | "component" | "componentOutline"

export type DeskNavItem = {
	/** Stable identity — the artifact path relative to the workspace root. */
	id: string
	label: string
	kind: DeskNavItemKind
	/** For componentOutline rows: the id of the component draft they belong to. */
	parentId?: string
	/** The artifact exists in the project's shape but has no file yet ("not started"). */
	missing?: boolean
	/** Resolved fidelity level (ladder default when frontmatter is silent). */
	fidelity?: string
	/** Body word count (frontmatter excluded). Components only. */
	wordCount?: number
	/** Open `[gap: …]` markers in the artifact. */
	openGaps?: number
	/** Waived `[gap-waived: …]` markers in the artifact. */
	waivedGaps?: number
	/** Open annotations in the artifact's sidecar. */
	openNotes?: number
}

/**
 * Where the last concierge session left off — the component whose
 * `plans/plan-collaborate-<N>.md` session notes were touched most recently.
 */
export type DeskResumePointer = {
	/** Nav item id (the component draft's id) the notes belong to. */
	id: string
	label: string
}

/** Host -> webview, nav channel. */
export type DeskNavHostMessage = {
	type: "navState"
	items: DeskNavItem[]
	activeId?: string
	resume?: DeskResumePointer
}

/** Webview -> host, nav channel. */
export type DeskNavWebviewMessage =
	| { type: "ready" }
	| { type: "openDocument"; id: string }
	/** Drop a pre-composed concierge intent into the chat rail's input box. */
	| { type: "composeIntent"; text: string }

/** Host -> webview envelope. */
export type DeskHostEnvelope =
	| { type: "booDesk"; channel: "doc"; payload: ManuscriptHostMessage }
	| { type: "booDesk"; channel: "nav"; payload: DeskNavHostMessage }

/** Webview -> host envelope. */
export type DeskWebviewEnvelope =
	| { type: "booDesk"; channel: "doc"; payload: ManuscriptWebviewMessage }
	| { type: "booDesk"; channel: "nav"; payload: DeskNavWebviewMessage }
