import { createAnchor } from "@roo/manuscriptViewerMessages"
import type { AnnotationAnchor } from "@roo/manuscriptViewerMessages"

import type { ManuscriptBlock } from "./parseBlocks"

export interface CapturedSelection {
	anchor: AnnotationAnchor
	/** Rendered plain text of the selection, for display in the composer. */
	quotePlainText: string
}

/**
 * Map a DOM selection in the rendered manuscript back to a source anchor.
 *
 * Strategy: the selection's plain text is searched for verbatim in the source
 * slice of the block(s) it falls in (prose selections rarely contain markdown
 * syntax, so this usually hits). If markdown syntax interrupts the match, fall
 * back to anchoring the plain quote at the block start — the host's re-anchor
 * search treats it as a quote to find, and orphans it honestly if it can't.
 */
export function captureSelection(
	selection: Selection,
	fullText: string,
	blocks: ManuscriptBlock[],
	findBlockIndex: (node: Node) => number | undefined,
): CapturedSelection | undefined {
	if (selection.isCollapsed || selection.rangeCount === 0) {
		return undefined
	}

	const quotePlainText = selection.toString().replace(/\s+/g, " ").trim()
	if (!quotePlainText) {
		return undefined
	}

	const range = selection.getRangeAt(0)
	const startBlock = findBlockIndex(range.startContainer)
	const endBlock = findBlockIndex(range.endContainer)
	if (startBlock === undefined && endBlock === undefined) {
		return undefined
	}

	const searchStart = blocks[startBlock ?? endBlock ?? 0]?.start ?? 0
	const searchEnd = blocks[endBlock ?? startBlock ?? blocks.length - 1]?.end ?? fullText.length
	const searchSlice = fullText.slice(searchStart, searchEnd)

	// Exact hit in the raw source (single-space-normalized quote may still miss
	// when the source wraps lines; try a raw-then-loose search).
	let localOffset = searchSlice.indexOf(quotePlainText)
	if (localOffset === -1) {
		localOffset = looseIndexOf(searchSlice, quotePlainText)
	}

	if (localOffset !== -1) {
		const offset = searchStart + localOffset
		const quote = fullText.slice(offset, offset + looseMatchLength(fullText, offset, quotePlainText))
		return { anchor: createAnchor(fullText, quote, offset), quotePlainText }
	}

	// Fallback: block-anchored plain quote.
	return { anchor: createAnchor(fullText, quotePlainText, searchStart), quotePlainText }
}

/** Search treating whitespace runs (incl. newlines) in haystack as one space. */
function looseIndexOf(haystack: string, needle: string): number {
	for (let i = 0; i < haystack.length; i++) {
		if (looseMatchLength(haystack, i, needle) !== -1) {
			return i
		}
	}
	return -1
}

/** Length matched in haystack at `from` if needle matches loosely; else -1. */
function looseMatchLength(haystack: string, from: number, needle: string): number {
	let hi = from
	let ni = 0
	while (ni < needle.length) {
		if (hi >= haystack.length) {
			return -1
		}
		const h = haystack[hi]
		const n = needle[ni]
		if (n === " ") {
			if (!/\s/.test(h)) {
				return -1
			}
			while (hi < haystack.length && /\s/.test(haystack[hi])) {
				hi++
			}
			ni++
		} else if (h === n) {
			hi++
			ni++
		} else {
			return -1
		}
	}
	return hi - from
}
