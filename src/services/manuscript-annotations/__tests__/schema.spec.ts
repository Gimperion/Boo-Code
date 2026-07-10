import { annotationFileSchema, annotationSchema } from "../schema"

describe("annotation schemas", () => {
	const validAnnotation = {
		id: "a1",
		anchor: { quote: "some prose", prefix: "before ", suffix: " after", offset: 10 },
		comment: "tighten this",
		createdAt: "2026-07-09T00:00:00.000Z",
		updatedAt: "2026-07-09T00:00:00.000Z",
	}

	it("defaults kind to comment and status to open", () => {
		const parsed = annotationSchema.parse(validAnnotation)
		expect(parsed.kind).toBe("comment")
		expect(parsed.status).toBe("open")
	})

	it("accepts a full file and rejects unknown versions", () => {
		expect(annotationFileSchema.parse({ version: 1, annotations: [validAnnotation] }).annotations).toHaveLength(1)
		expect(() => annotationFileSchema.parse({ version: 2, annotations: [] })).toThrow()
	})

	it("rejects an annotation with an empty quote or negative offset", () => {
		expect(() =>
			annotationSchema.parse({ ...validAnnotation, anchor: { ...validAnnotation.anchor, quote: "" } }),
		).toThrow()
		expect(() =>
			annotationSchema.parse({ ...validAnnotation, anchor: { ...validAnnotation.anchor, offset: -1 } }),
		).toThrow()
	})
})
