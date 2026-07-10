import type { Annotation } from "../manuscript-annotations/schema"

const MAX_QUOTE_LENGTH = 300

/** Truncate long quotes middle-out so both ends stay locatable in the manuscript. */
function formatQuote(quote: string): string {
	if (quote.length <= MAX_QUOTE_LENGTH) {
		return quote
	}
	const half = Math.floor(MAX_QUOTE_LENGTH / 2)
	return `${quote.slice(0, half)} […] ${quote.slice(-half)}`
}

/**
 * Build the handoff brief for a `revise` task from the writer's margin
 * annotations. The structure satisfies the revise agent's `inputs` spec
 * (see src/assets/boo-workspace/agents.yaml): (1) component + section/range,
 * (2) revision kind, (3) continuity constraints, (4) rewrite authorization.
 */
export function buildRevisePrompt(
	componentName: string,
	mainMdRelPath: string,
	annotations: Annotation[],
	extraInstructions?: string,
): string {
	const annotationLines = annotations
		.map((annotation, index) => {
			const label = annotation.kind === "rewrite" ? "rewrite" : "comment"
			const noteLabel = annotation.kind === "rewrite" ? "Suggested rewrite" : "Writer's note"
			return [
				`${index + 1}. [${label}] On the passage: "${formatQuote(annotation.anchor.quote)}"`,
				`   ${noteLabel}: ${annotation.comment}`,
			].join("\n")
		})
		.join("\n")

	const sections = [
		`Revise the manuscript at \`${mainMdRelPath}\` based on the writer's margin annotations below.`,
		[
			`(1) Component & sections: component "${componentName}". Each annotation identifies its passage by exact quote from main.md.`,
			`(2) Revision kind: writer-directed edits per annotation; annotations marked [rewrite] carry a suggested replacement to apply or adapt.`,
			`(3) Continuity constraints: none supplied beyond the annotations themselves; if an edit would contradict established canon, flag it and ask before changing.`,
			`(4) Authorization: surgical edits only, scoped to the annotated passages. No wholesale rewrites.`,
		].join("\n"),
		`Annotations:\n${annotationLines}`,
		`Do not edit or delete \`annotations.json\`; it is managed by the manuscript viewer.`,
	]

	if (extraInstructions?.trim()) {
		sections.push(`Additional instructions from the writer:\n${extraInstructions.trim()}`)
	}

	return sections.join("\n\n")
}
