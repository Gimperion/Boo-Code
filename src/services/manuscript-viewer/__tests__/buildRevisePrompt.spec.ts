import { buildRevisePrompt } from "../buildRevisePrompt"
import type { Annotation } from "../../manuscript-annotations/schema"

function makeAnnotation(overrides: Partial<Annotation>): Annotation {
	return {
		id: "a1",
		anchor: { quote: "She walked slowly", prefix: "", suffix: " toward", offset: 10 },
		comment: "Pacing drags here",
		kind: "comment",
		status: "open",
		createdAt: "2026-07-09T00:00:00.000Z",
		updatedAt: "2026-07-09T00:00:00.000Z",
		...overrides,
	}
}

describe("buildRevisePrompt", () => {
	it("includes the four revise handoff-brief elements and the annotations", () => {
		const prompt = buildRevisePrompt("my-novel", "components/my-novel/main.md", [makeAnnotation({})])

		expect(prompt).toContain("components/my-novel/main.md")
		expect(prompt).toContain('(1) Component & sections: component "my-novel"')
		expect(prompt).toContain("(2) Revision kind:")
		expect(prompt).toContain("(3) Continuity constraints:")
		expect(prompt).toContain("(4) Authorization: surgical edits only")
		expect(prompt).toContain('[comment] On the passage: "She walked slowly"')
		expect(prompt).toContain("Writer's note: Pacing drags here")
		expect(prompt).toContain("Do not edit or delete `annotations.json`")
	})

	it("formats rewrite annotations with the suggested replacement and appends extra instructions", () => {
		const prompt = buildRevisePrompt(
			"my-novel",
			"components/my-novel/main.md",
			[makeAnnotation({ kind: "rewrite", comment: "She crept toward the door." })],
			"Keep it under 200 words.",
		)

		expect(prompt).toContain("[rewrite] On the passage:")
		expect(prompt).toContain("Suggested rewrite: She crept toward the door.")
		expect(prompt).toContain("Additional instructions from the writer:\nKeep it under 200 words.")
	})

	it("truncates long quotes middle-out so both ends remain locatable", () => {
		const quote = "start-of-quote " + "x".repeat(400) + " end-of-quote"
		const prompt = buildRevisePrompt("n", "components/n/main.md", [
			makeAnnotation({ anchor: { quote, prefix: "", suffix: "", offset: 0 } }),
		])

		expect(prompt).toContain("start-of-quote")
		expect(prompt).toContain("end-of-quote")
		expect(prompt).toContain("[…]")
		expect(prompt).not.toContain("x".repeat(400))
	})
})
