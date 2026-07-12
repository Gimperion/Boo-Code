/**
 * Gap markers (`[gap: …]` / `[gap-waived: …]`, see packages/types fidelity.ts)
 * rendered as first-class affordances: before markdown rendering, each marker
 * is rewritten as a link whose href encodes its source position, and the
 * renderer's link override draws those as gap chips (click → answer it in the
 * rail). Offsets always refer to the ORIGINAL source, so anchors built from a
 * chip line up with what the host re-anchors against.
 */

export interface GapMarker {
	/** Character offset of the marker in the raw source. */
	offset: number
	/** Length of the full marker text in the raw source. */
	length: number
	question: string
	waived: boolean
}

// One pass matching both canonical prefixes ("[gap:" and "[gap-waived:").
const GAP_MARKER_REGEX = /\[gap(-waived)?:\s*([^\]]+)\]/g

const GAP_HREF_PREFIX = "#boo-gap:"

export function findGapMarkers(source: string, baseOffset = 0): GapMarker[] {
	const markers: GapMarker[] = []
	for (const match of source.matchAll(GAP_MARKER_REGEX)) {
		markers.push({
			offset: baseOffset + match.index,
			length: match[0].length,
			question: match[2].trim(),
			waived: match[1] !== undefined,
		})
	}
	return markers
}

/**
 * Rewrite each gap marker as `[<question>](#boo-gap:<offset>:<length>:<w|o>)`
 * so the markdown renderer's link override can draw it as a chip.
 */
export function renderGapLinks(source: string, baseOffset = 0): string {
	const markers = findGapMarkers(source, baseOffset)
	if (markers.length === 0) {
		return source
	}

	let out = ""
	let cursor = 0
	for (const marker of markers) {
		const localStart = marker.offset - baseOffset
		out += source.slice(cursor, localStart)
		out += `[${marker.question}](${GAP_HREF_PREFIX}${marker.offset}:${marker.length}:${marker.waived ? "w" : "o"})`
		cursor = localStart + marker.length
	}
	out += source.slice(cursor)
	return out
}

/** Decode a chip href produced by renderGapLinks; undefined for ordinary links. */
export function parseGapHref(href: string): { offset: number; length: number; waived: boolean } | undefined {
	if (!href.startsWith(GAP_HREF_PREFIX)) {
		return undefined
	}
	const [offset, length, flag] = href.slice(GAP_HREF_PREFIX.length).split(":")
	const parsed = { offset: Number(offset), length: Number(length), waived: flag === "w" }
	if (!Number.isInteger(parsed.offset) || !Number.isInteger(parsed.length) || parsed.length <= 0) {
		return undefined
	}
	return parsed
}

/**
 * When an annotation's anchor quote is (or starts inside) a gap marker, the
 * rendered document shows only the chip's question text — return that so the
 * highlight pass can still find it. Undefined for ordinary quotes.
 */
export function gapQuoteToPlain(quote: string): string | undefined {
	const [marker] = findGapMarkers(quote)
	return marker && marker.offset === 0 ? marker.question : undefined
}
