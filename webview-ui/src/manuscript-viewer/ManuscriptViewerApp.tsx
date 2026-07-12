import { useEffect, useMemo } from "react"
import { useTranslation } from "react-i18next"

import type { ManuscriptHostMessage, ManuscriptWebviewMessage } from "@roo/manuscriptViewerMessages"

import { loadTranslations } from "@src/i18n/setup"
import { vscode } from "@src/utils/vscode"

import { AnnotationComposer } from "./AnnotationComposer"
import { AnnotationPanel } from "./AnnotationPanel"
import { ManuscriptContent } from "./ManuscriptContent"
import { useManuscriptDoc, type DocTransport } from "./useManuscriptDoc"

/** Standalone (custom editor) transport: manuscript messages travel raw. */
function createRawTransport(): DocTransport {
	return {
		post: (message: ManuscriptWebviewMessage) => vscode.postMessage(message as never),
		subscribe: (onMessage) => {
			const handler = (event: MessageEvent<ManuscriptHostMessage>) => onMessage(event.data)
			window.addEventListener("message", handler)
			return () => window.removeEventListener("message", handler)
		},
	}
}

const ManuscriptViewerApp = () => {
	const { t } = useTranslation("manuscriptViewer")
	const transport = useMemo(createRawTransport, [])
	const doc = useManuscriptDoc(transport)

	useEffect(() => {
		loadTranslations()
	}, [])

	return (
		<div className="flex h-screen flex-col bg-ms-page text-ms-ink">
			<header className="flex items-center justify-between border-b border-vscode-panel-border px-6 py-3">
				<div className="flex items-baseline gap-3">
					<span className="text-xs font-semibold uppercase tracking-[0.14em] text-vscode-descriptionForeground">
						{t("toolbar.manuscript")}
					</span>
					<span className="font-manuscript text-lg">{doc.componentName}</span>
				</div>
				<div className="flex items-center gap-2">
					<button
						className="cursor-pointer rounded-none border border-vscode-panel-border bg-transparent px-3 py-1 text-xs uppercase tracking-[0.08em] text-vscode-descriptionForeground hover:text-ms-ink"
						onClick={doc.handleOpenRaw}>
						{t("toolbar.openRaw")}
					</button>
					<button
						className="cursor-pointer rounded-none border border-ms-accent bg-ms-accent px-4 py-1 text-xs font-semibold uppercase tracking-[0.08em] text-white disabled:cursor-default disabled:opacity-40"
						disabled={doc.openAnnotations.length === 0 || doc.reviseBusy}
						onClick={doc.handleRevise}>
						{doc.reviseBusy
							? t("toolbar.revising")
							: t("toolbar.revise", { count: doc.openAnnotations.length })}
					</button>
				</div>
			</header>

			<div className="flex min-h-0 flex-1">
				<main ref={doc.contentRef} className="min-w-0 flex-1 overflow-y-auto">
					<ManuscriptContent
						blocks={doc.blocks}
						annotations={doc.annotations}
						activeAnnotationId={doc.activeAnnotationId}
						onSelect={doc.handleSelect}
						onHighlightClick={doc.handleJumpTo}
						onGapClick={doc.handleGapClick}
					/>
				</main>
				<aside className="w-80 shrink-0 overflow-y-auto border-l border-vscode-panel-border">
					<AnnotationPanel
						annotations={doc.annotations}
						activeAnnotationId={doc.activeAnnotationId}
						onJumpTo={doc.handleJumpTo}
						onEdit={doc.handleEditAnnotation}
						onDelete={doc.handleDeleteAnnotation}
						onClearSent={doc.handleClearSent}
					/>
				</aside>
			</div>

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

export default ManuscriptViewerApp
