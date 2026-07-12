import { findGapMarkers, gapQuoteToPlain, parseGapHref, renderGapLinks } from "../gaps"

describe("findGapMarkers", () => {
	it("finds open and waived markers with source offsets", () => {
		const source = "Mara walks. [gap: what does she want?] Later. [gap-waived: name the dog?]"
		expect(findGapMarkers(source, 100)).toEqual([
			{ offset: 112, length: 26, question: "what does she want?", waived: false },
			{ offset: 146, length: 27, question: "name the dog?", waived: true },
		])
	})

	it("returns nothing for prose without markers", () => {
		expect(findGapMarkers("Just prose with [a link](https://example.com).")).toEqual([])
	})
})

describe("renderGapLinks / parseGapHref", () => {
	it("rewrites markers as links whose hrefs round-trip the source position", () => {
		const source = "By dusk. [gap: who waits?]"
		const rendered = renderGapLinks(source, 40)
		expect(rendered).toBe("By dusk. [who waits?](#boo-gap:49:17:o)")

		const href = rendered.match(/\((#[^)]+)\)/)![1]
		expect(parseGapHref(href)).toEqual({ offset: 49, length: 17, waived: false })
	})

	it("marks waived gaps in the href", () => {
		const rendered = renderGapLinks("[gap-waived: later]")
		expect(parseGapHref(rendered.match(/\((#[^)]+)\)/)![1])).toEqual({
			offset: 0,
			length: 19,
			waived: true,
		})
	})

	it("leaves ordinary links alone", () => {
		const source = "See [the notes](#notes)."
		expect(renderGapLinks(source)).toBe(source)
		expect(parseGapHref("#notes")).toBeUndefined()
	})
})

describe("gapQuoteToPlain", () => {
	it("maps a gap-marker quote to the chip's rendered question text", () => {
		expect(gapQuoteToPlain("[gap: what does she want?]")).toBe("what does she want?")
	})

	it("ignores quotes that merely contain a marker mid-quote", () => {
		expect(gapQuoteToPlain("dusk. [gap: who waits?]")).toBeUndefined()
		expect(gapQuoteToPlain("plain prose")).toBeUndefined()
	})
})
