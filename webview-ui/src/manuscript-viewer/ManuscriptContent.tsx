import { memo, useCallback, useEffect, useMemo, useRef } from "react"
import ReactMarkdown from "react-markdown"
import remarkGfm from "remark-gfm"
import { useTranslation } from "react-i18next"

import type { ResolvedAnnotation } from "@roo/manuscriptViewerMessages"

import { cn } from "@src/lib/utils"

import type { ManuscriptBlock } from "./parseBlocks"
import { clearHighlights, highlightTextNodes, toPlainQuote } from "./highlight"
import { gapQuoteToPlain, parseGapHref, renderGapLinks } from "./gaps"

interface ManuscriptContentProps {
	blocks: ManuscriptBlock[]
	annotations: ResolvedAnnotation[]
	activeAnnotationId?: string
	onSelect: (selection: Selection, findBlockIndex: (node: Node) => number | undefined) => void
	onHighlightClick: (annotationId: string) => void
	/** Click on an open gap chip: answer it (offsets refer to the raw source). */
	onGapClick: (offset: number, length: number, anchorRect: { top: number; left: number }) => void
}

const BLOCK_INDEX_ATTR = "data-block-index"

export const ManuscriptContent = memo(
	({ blocks, annotations, activeAnnotationId, onSelect, onHighlightClick, onGapClick }: ManuscriptContentProps) => {
		const { t } = useTranslation("manuscriptViewer")
		const containerRef = useRef<HTMLDivElement>(null)

		// Gap markers become chip links before rendering (offsets stay source-relative).
		const renderedSources = useMemo(
			() => blocks.map((block) => renderGapLinks(block.source, block.start)),
			[blocks],
		)

		// Re-apply highlights after each render of the prose or annotation set.
		useEffect(() => {
			const container = containerRef.current
			if (!container) {
				return
			}
			clearHighlights(container)
			for (const annotation of annotations) {
				if (annotation.resolvedOffset === -1) {
					continue
				}
				const blockEl = findBlockElementForOffset(container, blocks, annotation.resolvedOffset)
				if (!blockEl) {
					continue
				}
				// A quote that is itself a gap marker renders as the chip's question text.
				const plainQuote = gapQuoteToPlain(annotation.anchor.quote) ?? toPlainQuote(annotation.anchor.quote)
				const found = highlightTextNodes(blockEl, plainQuote, annotation.id)
				if (found) {
					for (const mark of Array.from(
						blockEl.querySelectorAll<HTMLElement>(`mark[data-annotation-id="${annotation.id}"]`),
					)) {
						mark.className = cn(
							"cursor-pointer",
							annotation.status === "open"
								? "bg-ms-gold/25 text-inherit"
								: "bg-vscode-descriptionForeground/15 text-inherit",
							annotation.id === activeAnnotationId && "outline outline-1 outline-ms-gold",
						)
					}
				}
			}
		}, [blocks, annotations, activeAnnotationId])

		const findBlockIndex = useCallback((node: Node): number | undefined => {
			let current: Node | null = node
			while (current) {
				if (current instanceof HTMLElement && current.hasAttribute(BLOCK_INDEX_ATTR)) {
					return Number(current.getAttribute(BLOCK_INDEX_ATTR))
				}
				current = current.parentNode
			}
			return undefined
		}, [])

		const handleMouseUp = useCallback(() => {
			const selection = window.getSelection()
			if (selection && !selection.isCollapsed) {
				onSelect(selection, findBlockIndex)
			}
		}, [onSelect, findBlockIndex])

		const handleClick = useCallback(
			(event: React.MouseEvent) => {
				const mark = (event.target as HTMLElement).closest?.("mark[data-annotation-id]")
				const id = mark?.getAttribute("data-annotation-id")
				if (id) {
					onHighlightClick(id)
				}
			},
			[onHighlightClick],
		)

		return (
			<div
				ref={containerRef}
				className="mx-auto max-w-[68ch] px-8 py-10 font-manuscript text-base leading-8"
				onMouseUp={handleMouseUp}
				onClick={handleClick}>
				{blocks.map((block) => (
					<div key={`${block.index}-${block.start}`} {...{ [BLOCK_INDEX_ATTR]: block.index }}>
						<ReactMarkdown
							remarkPlugins={[remarkGfm]}
							components={{
								h1: (props) => <h1 className="mb-6 mt-10 text-3xl font-semibold" {...props} />,
								h2: (props) => <h2 className="mb-4 mt-8 text-2xl font-semibold" {...props} />,
								h3: (props) => <h3 className="mb-3 mt-6 text-xl font-semibold" {...props} />,
								p: (props) => <p className="mb-5" {...props} />,
								blockquote: (props) => (
									<blockquote
										className="mb-5 border-l-2 border-ms-gold pl-4 text-vscode-descriptionForeground"
										{...props}
									/>
								),
								hr: () => <hr className="my-8 border-vscode-panel-border" />,
								ul: (props) => <ul className="mb-5 list-disc pl-6" {...props} />,
								ol: (props) => <ol className="mb-5 list-decimal pl-6" {...props} />,
								a: ({ href, children, ...props }) => {
									const gap = href ? parseGapHref(href) : undefined
									if (!gap) {
										return (
											<a href={href} {...props}>
												{children}
											</a>
										)
									}
									if (gap.waived) {
										return (
											<span className="mx-0.5 inline rounded-sm bg-vscode-descriptionForeground/10 px-1.5 py-0.5 font-sans text-[0.8em] text-vscode-descriptionForeground">
												<span className="mr-1 text-[0.85em] font-semibold uppercase tracking-[0.08em] opacity-70">
													{t("gap.waivedLabel")}
												</span>
												{children}
											</span>
										)
									}
									return (
										<button
											className="mx-0.5 inline cursor-pointer rounded-sm border border-ms-gold/50 bg-ms-gold/15 px-1.5 py-0.5 text-left font-sans text-[0.8em] text-ms-ink hover:bg-ms-gold/30"
											title={t("gap.tooltip")}
											onClick={(event) => {
												event.stopPropagation()
												const rect = event.currentTarget.getBoundingClientRect()
												onGapClick(gap.offset, gap.length, {
													top: rect.bottom,
													left: rect.left,
												})
											}}>
											<span className="mr-1 text-[0.85em] font-semibold uppercase tracking-[0.08em] text-ms-gold">
												{t("gap.label")}
											</span>
											{children}
										</button>
									)
								},
							}}>
							{renderedSources[block.index]}
						</ReactMarkdown>
					</div>
				))}
			</div>
		)
	},
)

ManuscriptContent.displayName = "ManuscriptContent"

function findBlockElementForOffset(
	container: HTMLElement,
	blocks: ManuscriptBlock[],
	offset: number,
): HTMLElement | null {
	const block = blocks.find((b) => offset >= b.start && offset < b.end) ?? blocks[blocks.length - 1]
	if (!block) {
		return null
	}
	return container.querySelector<HTMLElement>(`[${BLOCK_INDEX_ATTR}="${block.index}"]`)
}
