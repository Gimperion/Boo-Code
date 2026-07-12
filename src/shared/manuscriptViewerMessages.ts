import type { Annotation } from "../services/manuscript-annotations/schema"

export type { Annotation }
export type {
	AnnotationAnchor,
	AnnotationKind,
	AnnotationStatus,
	AnnotationFile,
} from "../services/manuscript-annotations/schema"
export type { ResolvedAnnotation } from "../services/manuscript-annotations/anchoring"
// Runtime re-export so the webview (which can only reach src/shared via the
// @roo alias) can build anchors with the same logic the host re-anchors with.
export { createAnchor, ANCHOR_CONTEXT_LENGTH } from "../services/manuscript-annotations/anchoring"

import type { ResolvedAnnotation } from "../services/manuscript-annotations/anchoring"

/**
 * Message protocol between the manuscript viewer webview and its host
 * (DocumentSession, driven by the Desk). Deliberately self-contained — this
 * channel does not share the chat webview's ExtensionMessage/WebviewMessage
 * unions.
 */

/** Host -> webview. */
export type ManuscriptHostMessage =
	| {
			type: "manuscriptState"
			text: string
			annotations: ResolvedAnnotation[]
			componentName: string
	  }
	| { type: "reviseError"; message: string }
	| { type: "reviseComposed" }

/** Webview -> host. */
export type ManuscriptWebviewMessage =
	| { type: "ready" }
	| { type: "saveAnnotation"; annotation: Annotation }
	| { type: "deleteAnnotation"; id: string }
	| { type: "clearSent" }
	| { type: "revise"; annotationIds: string[]; instructions?: string }
	| { type: "openRaw" }
