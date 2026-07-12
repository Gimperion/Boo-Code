import { useCallback, useEffect, useMemo, useRef, useState } from "react"

import { createAnchor } from "@roo/manuscriptViewerMessages"
import type {
	Annotation,
	ManuscriptHostMessage,
	ManuscriptWebviewMessage,
	ResolvedAnnotation,
} from "@roo/manuscriptViewerMessages"

import { parseBlocks, type ManuscriptBlock } from "./parseBlocks"
import { captureSelection, type CapturedSelection } from "./selection"

/**
 * How manuscript messages reach the host. The standalone viewer posts them
 * raw over the webview channel; the Desk wraps them in its doc-channel
 * envelope. The document state machine is identical either way.
 */
export interface DocTransport {
	post: (message: ManuscriptWebviewMessage) => void
	subscribe: (onMessage: (message: ManuscriptHostMessage) => void) => () => void
}

export interface ComposerState {
	captured: CapturedSelection
	/** Existing annotation being edited, if any. */
	existing?: Annotation
	anchorRect: { top: number; left: number }
}

export interface ManuscriptDoc {
	text: string
	componentName: string
	blocks: ManuscriptBlock[]
	annotations: ResolvedAnnotation[]
	openAnnotations: ResolvedAnnotation[]
	composer: ComposerState | undefined
	setComposer: (state: ComposerState | undefined) => void
	activeAnnotationId: string | undefined
	reviseBusy: boolean
	contentRef: React.RefObject<HTMLDivElement>
	handleSelect: (selection: Selection, findBlockIndex: (node: Node) => number | undefined) => void
	handleGapClick: (offset: number, length: number, anchorRect: { top: number; left: number }) => void
	handleSaveAnnotation: (annotation: Annotation) => void
	handleDeleteAnnotation: (id: string) => void
	handleEditAnnotation: (annotation: ResolvedAnnotation) => void
	handleRevise: () => void
	handleJumpTo: (id: string) => void
	handleClearSent: () => void
	handleOpenRaw: () => void
}

/** Per-document viewer state, shared by ManuscriptViewerApp and the Desk. */
export function useManuscriptDoc(transport: DocTransport): ManuscriptDoc {
	const [text, setText] = useState<string>("")
	const [componentName, setComponentName] = useState<string>("")
	const [annotations, setAnnotations] = useState<ResolvedAnnotation[]>([])
	const [composer, setComposer] = useState<ComposerState | undefined>()
	const [activeAnnotationId, setActiveAnnotationId] = useState<string | undefined>()
	const [reviseBusy, setReviseBusy] = useState(false)
	const contentRef = useRef<HTMLDivElement>(null)

	const blocks = useMemo(() => parseBlocks(text), [text])

	useEffect(() => {
		const unsubscribe = transport.subscribe((message) => {
			switch (message.type) {
				case "manuscriptState":
					setText(message.text)
					setComponentName(message.componentName)
					setAnnotations(message.annotations)
					setReviseBusy(false)
					break
				case "reviseStarted":
				case "reviseError":
					setReviseBusy(false)
					break
			}
		})
		transport.post({ type: "ready" })
		return unsubscribe
	}, [transport])

	const openAnnotations = useMemo(() => annotations.filter((a) => a.status === "open"), [annotations])

	const handleSelect = useCallback(
		(selection: Selection, findBlockIndex: (node: Node) => number | undefined) => {
			const captured = captureSelection(selection, text, blocks, findBlockIndex)
			if (!captured) {
				return
			}
			const rect = selection.getRangeAt(0).getBoundingClientRect()
			setComposer({ captured, anchorRect: { top: rect.bottom, left: rect.left } })
		},
		[text, blocks],
	)

	// Answer a gap: open the composer anchored to the marker itself, so the
	// writer's note rides the existing annotation → revise flow and the
	// specialist that consumes it removes the marker.
	const handleGapClick = useCallback(
		(offset: number, length: number, anchorRect: { top: number; left: number }) => {
			const quote = text.slice(offset, offset + length)
			if (!quote) {
				return
			}
			setComposer({ captured: { anchor: createAnchor(text, quote, offset), quotePlainText: quote }, anchorRect })
		},
		[text],
	)

	const handleSaveAnnotation = useCallback(
		(annotation: Annotation) => {
			transport.post({ type: "saveAnnotation", annotation })
			setComposer(undefined)
			window.getSelection()?.removeAllRanges()
		},
		[transport],
	)

	const handleDeleteAnnotation = useCallback(
		(id: string) => {
			transport.post({ type: "deleteAnnotation", id })
		},
		[transport],
	)

	const handleEditAnnotation = useCallback((annotation: ResolvedAnnotation) => {
		setComposer({
			captured: { anchor: annotation.anchor, quotePlainText: annotation.anchor.quote },
			existing: annotation,
			anchorRect: { top: window.innerHeight / 3, left: window.innerWidth / 4 },
		})
	}, [])

	const handleRevise = useCallback(() => {
		if (openAnnotations.length === 0 || reviseBusy) {
			return
		}
		setReviseBusy(true)
		transport.post({ type: "revise", annotationIds: openAnnotations.map((a) => a.id) })
	}, [openAnnotations, reviseBusy, transport])

	const handleJumpTo = useCallback((id: string) => {
		setActiveAnnotationId(id)
		const mark = contentRef.current?.querySelector(`mark[data-annotation-id="${id}"]`)
		mark?.scrollIntoView({ behavior: "smooth", block: "center" })
	}, [])

	const handleClearSent = useCallback(() => {
		transport.post({ type: "clearSent" })
	}, [transport])

	const handleOpenRaw = useCallback(() => {
		transport.post({ type: "openRaw" })
	}, [transport])

	return {
		text,
		componentName,
		blocks,
		annotations,
		openAnnotations,
		composer,
		setComposer,
		activeAnnotationId,
		reviseBusy,
		contentRef,
		handleSelect,
		handleGapClick,
		handleSaveAnnotation,
		handleDeleteAnnotation,
		handleEditAnnotation,
		handleRevise,
		handleJumpTo,
		handleClearSent,
		handleOpenRaw,
	}
}
