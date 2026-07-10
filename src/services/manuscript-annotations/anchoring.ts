import type { Annotation, AnnotationAnchor } from "./schema"

export const ANCHOR_CONTEXT_LENGTH = 32

export interface ResolvedAnnotation extends Annotation {
	/** Offset of the quote in the current document text, or -1 if orphaned. */
	resolvedOffset: number
}

/**
 * Length of the longest suffix of `a` that is a prefix of `b`.
 * Used to score how well an anchor's stored prefix lines up with the text
 * actually preceding a candidate occurrence.
 */
function overlapScore(a: string, b: string): number {
	const max = Math.min(a.length, b.length)
	for (let len = max; len > 0; len--) {
		if (a.slice(a.length - len) === b.slice(b.length - len)) {
			return len
		}
	}
	return 0
}

function commonPrefixLength(a: string, b: string): number {
	const max = Math.min(a.length, b.length)
	let i = 0
	while (i < max && a[i] === b[i]) {
		i++
	}
	return i
}

function findAllOccurrences(text: string, quote: string): number[] {
	const offsets: number[] = []
	let from = 0
	while (true) {
		const idx = text.indexOf(quote, from)
		if (idx === -1) {
			break
		}
		offsets.push(idx)
		from = idx + 1
	}
	return offsets
}

/**
 * Locate an anchor's quote in the current document text.
 * Returns the offset of the best occurrence, or -1 if the quote no longer exists.
 *
 * Strategy (v1, deliberately simple):
 * 1. Exact match at the stored offset wins immediately.
 * 2. Otherwise, find every occurrence of the quote and pick the one whose
 *    surrounding text best matches the stored prefix/suffix; ties broken by
 *    proximity to the stored offset.
 * 3. No occurrence at all -> -1 (orphaned).
 */
export function resolveAnchor(text: string, anchor: AnchorInput): number {
	const { quote, prefix, suffix, offset } = anchor

	if (text.startsWith(quote, offset)) {
		return offset
	}

	const occurrences = findAllOccurrences(text, quote)
	if (occurrences.length === 0) {
		return -1
	}
	if (occurrences.length === 1) {
		return occurrences[0]
	}

	let best = occurrences[0]
	let bestScore = -1
	let bestDistance = Number.POSITIVE_INFINITY
	for (const candidate of occurrences) {
		const before = text.slice(Math.max(0, candidate - ANCHOR_CONTEXT_LENGTH), candidate)
		const after = text.slice(candidate + quote.length, candidate + quote.length + ANCHOR_CONTEXT_LENGTH)
		const score = overlapScore(prefix, before) + commonPrefixLength(suffix, after)
		const distance = Math.abs(candidate - offset)
		if (score > bestScore || (score === bestScore && distance < bestDistance)) {
			best = candidate
			bestScore = score
			bestDistance = distance
		}
	}
	return best
}

type AnchorInput = Pick<AnnotationAnchor, "quote" | "prefix" | "suffix" | "offset">

/**
 * Re-anchor a set of annotations against the current document text.
 * - Annotations whose quote is found get `resolvedOffset` set (and their stored
 *   offset refreshed in the returned copy); an "orphaned" annotation that
 *   anchors again is revived to "open".
 * - Annotations whose quote is gone become "orphaned" with resolvedOffset -1,
 *   unless they were already "sent"/"resolved" (those keep their status; they
 *   were consumed and just lose their highlight).
 *
 * Pure function: returns new annotation objects, never mutates the input.
 */
export function reanchorAnnotations(text: string, annotations: Annotation[]): ResolvedAnnotation[] {
	return annotations.map((annotation) => {
		const resolvedOffset = resolveAnchor(text, annotation.anchor)
		if (resolvedOffset === -1) {
			const status =
				annotation.status === "sent" || annotation.status === "resolved" ? annotation.status : "orphaned"
			return { ...annotation, status, resolvedOffset }
		}
		const status = annotation.status === "orphaned" ? "open" : annotation.status
		return {
			...annotation,
			status,
			anchor: { ...annotation.anchor, offset: resolvedOffset },
			resolvedOffset,
		}
	})
}

/**
 * Build an anchor for a quote found at `offset` in `text`, capturing
 * surrounding context. Used host-side in tests and webview-side when creating
 * annotations from a selection.
 */
export function createAnchor(text: string, quote: string, offset: number): AnnotationAnchor {
	return {
		quote,
		prefix: text.slice(Math.max(0, offset - ANCHOR_CONTEXT_LENGTH), offset),
		suffix: text.slice(offset + quote.length, offset + quote.length + ANCHOR_CONTEXT_LENGTH),
		offset,
	}
}
