import { createAnchor, reanchorAnnotations, resolveAnchor } from "../anchoring"
import type { Annotation } from "../schema"

function makeAnnotation(overrides: Partial<Annotation> & { anchor: Annotation["anchor"] }): Annotation {
	return {
		id: "a1",
		comment: "note",
		kind: "comment",
		status: "open",
		createdAt: "2026-07-09T00:00:00.000Z",
		updatedAt: "2026-07-09T00:00:00.000Z",
		...overrides,
	}
}

describe("resolveAnchor", () => {
	it("returns the stored offset when the quote still matches there", () => {
		const text = "The rain fell against the windows."
		const offset = text.indexOf("fell")
		expect(resolveAnchor(text, createAnchor(text, "fell", offset))).toBe(offset)
	})

	it("finds a quote that moved elsewhere in the document", () => {
		const original = "Chapter one.\n\nShe walked slowly toward the door."
		const anchor = createAnchor(original, "walked slowly", original.indexOf("walked slowly"))
		const edited = "Chapter one.\n\nA new paragraph was inserted here.\n\nShe walked slowly toward the door."
		expect(resolveAnchor(edited, anchor)).toBe(edited.indexOf("walked slowly"))
	})

	it("disambiguates duplicate quotes using prefix/suffix context", () => {
		const original = "He said hello to the guard. She said hello to the cook."
		const secondOffset = original.indexOf("said hello", original.indexOf("said hello") + 1)
		const anchor = createAnchor(original, "said hello", secondOffset)
		// Shift the document so the stored offset no longer matches either occurrence.
		const edited = "PROLOGUE\n\n" + original
		expect(resolveAnchor(edited, anchor)).toBe(edited.indexOf("said hello", edited.indexOf("cook") - 30))
	})

	it("returns -1 when the quote no longer exists", () => {
		const original = "The dragon slept."
		const anchor = createAnchor(original, "dragon", original.indexOf("dragon"))
		expect(resolveAnchor("The wyvern slept.", anchor)).toBe(-1)
	})
})

describe("reanchorAnnotations", () => {
	it("refreshes offsets and marks vanished open annotations as orphaned", () => {
		const original = "Alpha beta gamma delta."
		const kept = makeAnnotation({ id: "kept", anchor: createAnchor(original, "gamma", original.indexOf("gamma")) })
		const gone = makeAnnotation({ id: "gone", anchor: createAnchor(original, "beta", original.indexOf("beta")) })
		const edited = "Intro. Alpha gamma delta."

		const [keptResolved, goneResolved] = reanchorAnnotations(edited, [kept, gone])

		expect(keptResolved.resolvedOffset).toBe(edited.indexOf("gamma"))
		expect(keptResolved.anchor.offset).toBe(edited.indexOf("gamma"))
		expect(keptResolved.status).toBe("open")
		expect(goneResolved.resolvedOffset).toBe(-1)
		expect(goneResolved.status).toBe("orphaned")
		// Pure: inputs untouched.
		expect(gone.status).toBe("open")
	})

	it("keeps sent annotations sent when their quote disappears, and revives orphans that re-anchor", () => {
		const text = "Alpha beta gamma."
		const sent = makeAnnotation({
			id: "sent",
			status: "sent",
			anchor: { quote: "vanished text", prefix: "", suffix: "", offset: 0 },
		})
		const orphan = makeAnnotation({
			id: "orphan",
			status: "orphaned",
			anchor: createAnchor(text, "beta", text.indexOf("beta")),
		})

		const [sentResolved, orphanResolved] = reanchorAnnotations(text, [sent, orphan])

		expect(sentResolved.status).toBe("sent")
		expect(sentResolved.resolvedOffset).toBe(-1)
		expect(orphanResolved.status).toBe("open")
		expect(orphanResolved.resolvedOffset).toBe(text.indexOf("beta"))
	})
})
