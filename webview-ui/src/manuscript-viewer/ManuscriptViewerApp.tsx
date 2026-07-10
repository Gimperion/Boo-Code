import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useTranslation } from "react-i18next"

import type {
	Annotation,
	ManuscriptHostMessage,
	ManuscriptWebviewMessage,
	ResolvedAnnotation,
} from "@roo/manuscriptViewerMessages"

import { loadTranslations } from "@src/i18n/setup"
import { vscode } from "@src/utils/vscode"

import { parseBlocks } from "./parseBlocks"
import { captureSelection, type CapturedSelection } from "./selection"
import { AnnotationComposer } from "./AnnotationComposer"
import { AnnotationPanel } from "./AnnotationPanel"
import { ManuscriptContent } from "./ManuscriptContent"

function postToHost(message: ManuscriptWebviewMessage) {
	vscode.postMessage(message as never)
}

interface ComposerState {
	captured: CapturedSelection
	/** Existing annotation being edited, if any. */
	existing?: Annotation
	anchorRect: { top: number; left: number }
}

const ManuscriptViewerApp = () => {
	const { t } = useTranslation("manuscriptViewer")
	const [text, setText] = useState<string>("")
	const [componentName, setComponentName] = useState<string>("")
	const [annotations, setAnnotations] = useState<ResolvedAnnotation[]>([])
	const [composer, setComposer] = useState<ComposerState | undefined>()
	const [activeAnnotationId, setActiveAnnotationId] = useState<string | undefined>()
	const [reviseBusy, setReviseBusy] = useState(false)
	const contentRef = useRef<HTMLDivElement>(null)

	const blocks = useMemo(() => parseBlocks(text), [text])

	useEffect(() => {
		loadTranslations()
	}, [])

	useEffect(() => {
		const onMessage = (event: MessageEvent<ManuscriptHostMessage>) => {
			const message = event.data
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
		}
		window.addEventListener("message", onMessage)
		postToHost({ type: "ready" })
		return () => window.removeEventListener("message", onMessage)
	}, [])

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

	const handleSaveAnnotation = useCallback((annotation: Annotation) => {
		postToHost({ type: "saveAnnotation", annotation })
		setComposer(undefined)
		window.getSelection()?.removeAllRanges()
	}, [])

	const handleDeleteAnnotation = useCallback((id: string) => {
		postToHost({ type: "deleteAnnotation", id })
	}, [])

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
		postToHost({ type: "revise", annotationIds: openAnnotations.map((a) => a.id) })
	}, [openAnnotations, reviseBusy])

	const handleJumpTo = useCallback((id: string) => {
		setActiveAnnotationId(id)
		const mark = contentRef.current?.querySelector(`mark[data-annotation-id="${id}"]`)
		mark?.scrollIntoView({ behavior: "smooth", block: "center" })
	}, [])

	return (
		<div className="flex h-screen flex-col bg-ms-page text-ms-ink">
			<header className="flex items-center justify-between border-b border-vscode-panel-border px-6 py-3">
				<div className="flex items-baseline gap-3">
					<span className="text-xs font-semibold uppercase tracking-[0.14em] text-vscode-descriptionForeground">
						{t("toolbar.manuscript")}
					</span>
					<span className="font-manuscript text-lg">{componentName}</span>
				</div>
				<div className="flex items-center gap-2">
					<button
						className="cursor-pointer rounded-none border border-vscode-panel-border bg-transparent px-3 py-1 text-xs uppercase tracking-[0.08em] text-vscode-descriptionForeground hover:text-ms-ink"
						onClick={() => postToHost({ type: "openRaw" })}>
						{t("toolbar.openRaw")}
					</button>
					<button
						className="cursor-pointer rounded-none border border-ms-accent bg-ms-accent px-4 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-white disabled:cursor-default disabled:opacity-40"
						disabled={openAnnotations.length === 0 || reviseBusy}
						onClick={handleRevise}>
						{reviseBusy ? t("toolbar.revising") : t("toolbar.revise", { count: openAnnotations.length })}
					</button>
				</div>
			</header>

			<div className="flex min-h-0 flex-1">
				<main ref={contentRef} className="min-w-0 flex-1 overflow-y-auto">
					<ManuscriptContent
						blocks={blocks}
						annotations={annotations}
						activeAnnotationId={activeAnnotationId}
						onSelect={handleSelect}
						onHighlightClick={handleJumpTo}
					/>
				</main>
				<aside className="w-80 shrink-0 overflow-y-auto border-l border-vscode-panel-border">
					<AnnotationPanel
						annotations={annotations}
						activeAnnotationId={activeAnnotationId}
						onJumpTo={handleJumpTo}
						onEdit={handleEditAnnotation}
						onDelete={handleDeleteAnnotation}
						onClearSent={() => postToHost({ type: "clearSent" })}
					/>
				</aside>
			</div>

			{composer && (
				<AnnotationComposer
					captured={composer.captured}
					existing={composer.existing}
					anchorRect={composer.anchorRect}
					onSave={handleSaveAnnotation}
					onCancel={() => setComposer(undefined)}
				/>
			)}
		</div>
	)
}

export default ManuscriptViewerApp
