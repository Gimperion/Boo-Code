import { unified } from "unified"
import remarkParse from "remark-parse"
import remarkGfm from "remark-gfm"

export interface ManuscriptBlock {
	/** Index of the block within the document. */
	index: number
	/** Character offset range [start, end) of this block in the raw source. */
	start: number
	end: number
	/** Raw markdown source slice for this block. */
	source: string
}

const processor = unified().use(remarkParse).use(remarkGfm)

/**
 * Split raw markdown into top-level blocks, each carrying its source offset
 * range. Blocks are the unit for highlight scoping and selection→source
 * mapping in the manuscript viewer.
 */
export function parseBlocks(text: string): ManuscriptBlock[] {
	const tree = processor.parse(text)
	const blocks: ManuscriptBlock[] = []

	for (const node of tree.children) {
		const start = node.position?.start?.offset
		const end = node.position?.end?.offset
		if (start === undefined || end === undefined) {
			continue
		}
		blocks.push({ index: blocks.length, start, end, source: text.slice(start, end) })
	}

	return blocks
}
