import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useTranslation } from "react-i18next"

import type { DeskHostEnvelope, DeskNavItem, DeskResumePointer, DeskWebviewEnvelope } from "@roo/booDeskMessages"
import type { ManuscriptWebviewMessage } from "@roo/manuscriptViewerMessages"

import { loadTranslations } from "@src/i18n/setup"
import { vscode } from "@src/utils/vscode"
import { cn } from "@src/lib/utils"

import ChatApp from "../App"
import { AnnotationComposer } from "../manuscript-viewer/AnnotationComposer"
import { AnnotationPanel } from "../manuscript-viewer/AnnotationPanel"
import { ManuscriptContent } from "../manuscript-viewer/ManuscriptContent"
import { useManuscriptDoc, type DocTransport } from "../manuscript-viewer/useManuscriptDoc"
import { DeskHome } from "./DeskHome"
import { DeskNavigator } from "./DeskNavigator"

function postEnvelope(envelope: DeskWebviewEnvelope) {
	vscode.postMessage(envelope as never)
}

/** Desk transport: manuscript messages travel inside the doc-channel envelope. */
function createDeskDocTransport(): DocTransport {
	return {
		post: (message: ManuscriptWebviewMessage) =>
			postEnvelope({ type: "booDesk", channel: "doc", payload: message }),
		subscribe: (onMessage) => {
			const handler = (event: MessageEvent<DeskHostEnvelope>) => {
				const envelope = event.data
				if (envelope?.type === "booDesk" && envelope.channel === "doc") {
					onMessage(envelope.payload)
				}
			}
			window.addEventListener("message", handler)
			return () => window.removeEventListener("message", handler)
		},
	}
}

function useDeskNav() {
	const [items, setItems] = useState<DeskNavItem[]>([])
	const [activeId, setActiveId] = useState<string | undefined>()
	const [resume, setResume] = useState<DeskResumePointer | undefined>()

	useEffect(() => {
		const handler = (event: MessageEvent<DeskHostEnvelope>) => {
			const envelope = event.data
			if (envelope?.type === "booDesk" && envelope.channel === "nav" && envelope.payload.type === "navState") {
				setItems(envelope.payload.items)
				setActiveId(envelope.payload.activeId)
				setResume(envelope.payload.resume)
			}
		}
		window.addEventListener("message", handler)
		postEnvelope({ type: "booDesk", channel: "nav", payload: { type: "ready" } })
		return () => window.removeEventListener("message", handler)
	}, [])

	const openDocument = useCallback((id: string) => {
		postEnvelope({ type: "booDesk", channel: "nav", payload: { type: "openDocument", id } })
	}, [])

	return { items, activeId, resume, openDocument }
}

type RailTab = "chat" | "annotations"

/** The rail's current width (w-96) is its floor — widening is the only direction. */
const RAIL_MIN_WIDTH = 384

function useRailWidth() {
	const [width, setWidth] = useState(RAIL_MIN_WIDTH)
	const draggingRef = useRef(false)

	const handlePointerDown = useCallback((event: React.PointerEvent) => {
		event.preventDefault()
		draggingRef.current = true
		document.body.style.cursor = "col-resize"
	}, [])

	useEffect(() => {
		const handlePointerMove = (event: PointerEvent) => {
			if (!draggingRef.current) {
				return
			}
			const next = window.innerWidth - event.clientX
			setWidth(Math.max(RAIL_MIN_WIDTH, next))
		}
		const stopDragging = () => {
			draggingRef.current = false
			document.body.style.cursor = ""
		}
		window.addEventListener("pointermove", handlePointerMove)
		window.addEventListener("pointerup", stopDragging)
		return () => {
			window.removeEventListener("pointermove", handlePointerMove)
			window.removeEventListener("pointerup", stopDragging)
		}
	}, [])

	return { width, handlePointerDown }
}

/**
 * The Desk — the unified writing workspace (planning/2026-07-11-unified-workspace.md):
 * navigator | document | conversation rail, in one editor-area webview. The rail
 * hosts the full chat app; Phase A tabs it with the annotation list.
 */
const DeskApp = () => {
	const { t } = useTranslation("desk")
	const { t: tManuscript } = useTranslation("manuscriptViewer")
	const { items, activeId, resume, openDocument } = useDeskNav()
	const docTransport = useMemo(createDeskDocTransport, [])
	const [railTab, setRailTab] = useState<RailTab>("chat")
	const [navCollapsed, setNavCollapsed] = useState(false)
	const { width: railWidth, handlePointerDown: handleRailResizeStart } = useRailWidth()
	// A composed revise brief lands in the chat rail's composer — surface the
	// chat tab so the writer sees it (same as a Home action's handleIntent).
	const handleReviseComposed = useCallback(() => setRailTab("chat"), [])
	const doc = useManuscriptDoc(docTransport, handleReviseComposed)

	// An action button pre-composed a concierge intent: surface the chat tab
	// and ask the host to drop the text into the (editable) chat box.
	const handleIntent = useCallback((text: string) => {
		setRailTab("chat")
		postEnvelope({ type: "booDesk", channel: "nav", payload: { type: "composeIntent", text } })
	}, [])

	useEffect(() => {
		loadTranslations()
	}, [])

	// Leaving a document invalidates any in-progress annotation composer.
	// (setComposer is a useState setter, so this only fires on activeId changes.)
	const { setComposer } = doc
	useEffect(() => {
		setComposer(undefined)
	}, [activeId, setComposer])

	const hasDocument = activeId !== undefined && doc.text.length > 0

	return (
		<div className="flex h-screen bg-ms-page text-ms-ink">
			{navCollapsed ? (
				<div className="flex shrink-0 flex-col items-center border-r border-vscode-panel-border pt-4">
					<button
						className="cursor-pointer border-none bg-transparent px-2 text-vscode-descriptionForeground hover:text-ms-ink"
						title={t("navigator.expand")}
						onClick={() => setNavCollapsed(false)}>
						<span className="codicon codicon-chevron-right" />
					</button>
				</div>
			) : (
				<div className="w-56 shrink-0 border-r border-vscode-panel-border">
					<DeskNavigator
						items={items}
						activeId={activeId}
						onOpen={openDocument}
						onIntent={handleIntent}
						onCollapse={() => setNavCollapsed(true)}
					/>
				</div>
			)}

			<main className="flex min-w-0 flex-1 flex-col">
				{hasDocument ? (
					<>
						<header className="flex items-center justify-between border-b border-vscode-panel-border px-6 py-3">
							<span className="font-manuscript text-lg">{doc.componentName}</span>
							<div className="flex items-center gap-2">
								<button
									className="cursor-pointer rounded-none border border-vscode-panel-border bg-transparent px-3 py-1 text-xs uppercase tracking-[0.08em] text-vscode-descriptionForeground hover:text-ms-ink"
									onClick={doc.handleOpenRaw}>
									{tManuscript("toolbar.openRaw")}
								</button>
								<button
									className="cursor-pointer rounded-none border border-ms-accent bg-ms-accent px-4 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-white disabled:cursor-default disabled:opacity-40"
									disabled={doc.openAnnotations.length === 0 || doc.reviseBusy}
									onClick={doc.handleRevise}>
									{doc.reviseBusy
										? tManuscript("toolbar.revising")
										: tManuscript("toolbar.revise", { count: doc.openAnnotations.length })}
								</button>
							</div>
						</header>
						<div ref={doc.contentRef} className="min-h-0 flex-1 overflow-y-auto">
							<ManuscriptContent
								blocks={doc.blocks}
								annotations={doc.annotations}
								activeAnnotationId={doc.activeAnnotationId}
								onSelect={doc.handleSelect}
								onHighlightClick={doc.handleJumpTo}
								onGapClick={doc.handleGapClick}
							/>
						</div>
					</>
				) : (
					<DeskHome items={items} resume={resume} onIntent={handleIntent} />
				)}
			</main>

			<aside
				className="relative flex shrink-0 flex-col border-l border-vscode-panel-border"
				style={{ width: railWidth }}>
				{/* Drag handle: widens the rail leftward; RAIL_MIN_WIDTH is the floor. */}
				<div
					className="absolute -left-1 top-0 z-10 h-full w-2 cursor-col-resize"
					onPointerDown={handleRailResizeStart}
				/>
				<div className="flex shrink-0 border-b border-vscode-panel-border">
					{(["chat", "annotations"] as const).map((tab) => (
						<button
							key={tab}
							className={cn(
								"flex-1 cursor-pointer border-none bg-transparent py-2 text-xs font-semibold uppercase tracking-[0.08em]",
								railTab === tab ? "text-ms-ink" : "text-vscode-descriptionForeground hover:text-ms-ink",
							)}
							onClick={() => setRailTab(tab)}>
							{t(`rail.${tab}`)}
							{tab === "annotations" && doc.openAnnotations.length > 0 && (
								<span className="ml-1">({doc.openAnnotations.length})</span>
							)}
						</button>
					))}
				</div>
				{/* transform-gpu makes this the containing block for ChatView's
				    fixed-position root, confining the chat app to the rail. Kept
				    mounted while hidden so the conversation survives tab switches. */}
				<div
					className={cn(
						"relative min-h-0 flex-1 transform-gpu overflow-hidden",
						railTab !== "chat" && "hidden",
					)}>
					<ChatApp />
				</div>
				<div className={cn("min-h-0 flex-1 overflow-y-auto", railTab !== "annotations" && "hidden")}>
					<AnnotationPanel
						annotations={doc.annotations}
						activeAnnotationId={doc.activeAnnotationId}
						onJumpTo={(id) => {
							setRailTab("annotations")
							doc.handleJumpTo(id)
						}}
						onEdit={doc.handleEditAnnotation}
						onDelete={doc.handleDeleteAnnotation}
						onClearSent={doc.handleClearSent}
					/>
				</div>
			</aside>

			{doc.composer && (
				<AnnotationComposer
					captured={doc.composer.captured}
					existing={doc.composer.existing}
					anchorRect={doc.composer.anchorRect}
					onSave={doc.handleSaveAnnotation}
					onCancel={() => doc.setComposer(undefined)}
				/>
			)}
		</div>
	)
}

export default DeskApp
