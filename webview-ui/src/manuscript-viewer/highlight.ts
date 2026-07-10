/**
 * DOM-side highlight rendering: locate an annotation's quote inside a rendered
 * block element and wrap the matching text in <mark data-annotation-id>.
 * Matching happens on the rendered plain text, so markdown syntax in the
 * stored (source) quote is stripped before searching.
 */

/** Reduce a source-markdown quote to its rendered plain text, approximately. */
export function toPlainQuote(quote: string): string {
	return quote
		.replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1") // links/images -> label
		.replace(/[*_~`]/g, "")
		.replace(/\s+/g, " ")
		.trim()
}

interface TextSlice {
	node: Text
	start: number
}

/** Concatenate the element's text nodes, remembering where each begins. */
function collectText(container: HTMLElement): { text: string; slices: TextSlice[] } {
	const walker = container.ownerDocument.createTreeWalker(container, NodeFilter.SHOW_TEXT)
	const slices: TextSlice[] = []
	let text = ""
	let node: Node | null
	while ((node = walker.nextNode())) {
		slices.push({ node: node as Text, start: text.length })
		text += node.textContent ?? ""
	}
	return { text, slices }
}

/**
 * Wrap the first occurrence of `plainQuote` within `container` in mark
 * elements (one per intersected text node). Returns true if a match was found.
 * Idempotent per annotation id: skips if a mark for this id already exists.
 */
export function highlightTextNodes(container: HTMLElement, plainQuote: string, annotationId: string): boolean {
	if (!plainQuote || container.querySelector(`mark[data-annotation-id="${annotationId}"]`)) {
		return container.querySelector(`mark[data-annotation-id="${annotationId}"]`) !== null
	}

	const { text, slices } = collectText(container)
	// Whitespace in rendered text can differ from the quote's; normalize both
	// sides by collapsing runs of whitespace during the scan.
	const matchStart = text.indexOf(plainQuote)
	const start = matchStart !== -1 ? matchStart : normalizedIndexOf(text, plainQuote)
	if (start === -1) {
		return false
	}
	const end = start + (matchStart !== -1 ? plainQuote.length : matchLengthAt(text, start, plainQuote))

	const doc = container.ownerDocument
	for (const slice of slices) {
		const nodeStart = slice.start
		const nodeEnd = nodeStart + (slice.node.textContent?.length ?? 0)
		const overlapStart = Math.max(start, nodeStart)
		const overlapEnd = Math.min(end, nodeEnd)
		if (overlapStart >= overlapEnd) {
			continue
		}

		const range = doc.createRange()
		range.setStart(slice.node, overlapStart - nodeStart)
		range.setEnd(slice.node, overlapEnd - nodeStart)
		const mark = doc.createElement("mark")
		mark.dataset.annotationId = annotationId
		try {
			range.surroundContents(mark)
		} catch {
			// Range crossed an element boundary inside this text node's parent;
			// skip this fragment rather than corrupting the DOM.
		}
	}
	return true
}

/** Remove every highlight mark, unwrapping its text back into place. */
export function clearHighlights(container: HTMLElement): void {
	for (const mark of Array.from(container.querySelectorAll("mark[data-annotation-id]"))) {
		const parent = mark.parentNode
		if (!parent) {
			continue
		}
		while (mark.firstChild) {
			parent.insertBefore(mark.firstChild, mark)
		}
		parent.removeChild(mark)
		parent.normalize()
	}
}

/** indexOf that treats any whitespace run as equivalent to a single space. */
function normalizedIndexOf(haystack: string, needle: string): number {
	const normNeedle = needle.replace(/\s+/g, " ").trim()
	if (!normNeedle) {
		return -1
	}
	for (let i = 0; i < haystack.length; i++) {
		if (matchLengthAt(haystack, i, normNeedle) !== -1) {
			return i
		}
	}
	return -1
}

/**
 * If `needle` (whitespace-normalized) matches `haystack` starting at `from`,
 * return the matched length in haystack characters; otherwise -1.
 */
function matchLengthAt(haystack: string, from: number, needle: string): number {
	let hi = from
	let ni = 0
	while (ni < needle.length) {
		if (hi >= haystack.length) {
			return -1
		}
		const h = haystack[hi]
		const n = needle[ni]
		if (/\s/.test(n)) {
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
		} else if (/\s/.test(h) && ni > 0) {
			// Extra rendered whitespace (e.g. soft line break) not in the quote.
			hi++
		} else {
			return -1
		}
	}
	return hi - from
}
