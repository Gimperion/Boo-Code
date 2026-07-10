import { z } from "zod"

/**
 * Annotations anchor to the raw markdown source of a component's main.md,
 * Hypothesis-style: an exact quote plus surrounding context and the character
 * offset at creation time. Re-anchoring (see anchoring.ts) tolerates the
 * document shifting underneath the annotation.
 */
export const annotationAnchorSchema = z.object({
	/** Exact text selected, as it appears in the raw markdown source. */
	quote: z.string().min(1),
	/** Up to 32 chars of source immediately before the quote. */
	prefix: z.string(),
	/** Up to 32 chars of source immediately after the quote. */
	suffix: z.string(),
	/** Character offset of the quote start in main.md at creation time. */
	offset: z.number().int().nonnegative(),
})

export type AnnotationAnchor = z.infer<typeof annotationAnchorSchema>

export const annotationKindSchema = z.enum(["comment", "rewrite"])
export type AnnotationKind = z.infer<typeof annotationKindSchema>

export const annotationStatusSchema = z.enum(["open", "orphaned", "sent", "resolved"])
export type AnnotationStatus = z.infer<typeof annotationStatusSchema>

export const annotationSchema = z.object({
	id: z.string().min(1),
	anchor: annotationAnchorSchema,
	/** The writer's note; for kind "rewrite" this is the suggested replacement. */
	comment: z.string(),
	kind: annotationKindSchema.default("comment"),
	status: annotationStatusSchema.default("open"),
	createdAt: z.string(),
	updatedAt: z.string(),
	/** Task that consumed this annotation via the Revise flow. */
	sentTaskId: z.string().optional(),
})

export type Annotation = z.infer<typeof annotationSchema>

export const annotationFileSchema = z.object({
	version: z.literal(1),
	annotations: z.array(annotationSchema),
})

export type AnnotationFile = z.infer<typeof annotationFileSchema>

export const ANNOTATIONS_FILENAME = "annotations.json"

export function emptyAnnotationFile(): AnnotationFile {
	return { version: 1, annotations: [] }
}
