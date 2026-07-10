import { clearHighlights, highlightTextNodes, toPlainQuote } from "../highlight"

function makeContainer(html: string): HTMLElement {
	const el = document.createElement("div")
	el.innerHTML = html
	document.body.appendChild(el)
	return el
}

afterEach(() => {
	document.body.innerHTML = ""
})

describe("toPlainQuote", () => {
	it("strips inline markdown syntax and collapses whitespace", () => {
		expect(toPlainQuote("a **bold** and _quiet_\n`move`")).toBe("a bold and quiet move")
		expect(toPlainQuote("see [the door](path.md)")).toBe("see the door")
	})
})

describe("highlightTextNodes", () => {
	it("wraps a quote that spans styled inline elements", () => {
		const container = makeContainer("<p>a very <strong>bold</strong> move indeed</p>")

		expect(highlightTextNodes(container, "very bold move", "a1")).toBe(true)

		const marks = Array.from(container.querySelectorAll('mark[data-annotation-id="a1"]'))
		expect(marks.length).toBeGreaterThan(0)
		expect(marks.map((m) => m.textContent).join("")).toBe("very bold move")
		expect(container.textContent).toBe("a very bold move indeed")
	})

	it("returns false when the quote is not present", () => {
		const container = makeContainer("<p>nothing to see</p>")
		expect(highlightTextNodes(container, "missing text", "a1")).toBe(false)
		expect(container.querySelector("mark")).toBeNull()
	})

	it("supports multiple annotations and clearHighlights restores the text", () => {
		const container = makeContainer("<p>first passage here, second passage there</p>")

		expect(highlightTextNodes(container, "first passage", "a1")).toBe(true)
		expect(highlightTextNodes(container, "second passage", "a2")).toBe(true)
		expect(container.querySelectorAll("mark").length).toBe(2)

		clearHighlights(container)
		expect(container.querySelector("mark")).toBeNull()
		expect(container.textContent).toBe("first passage here, second passage there")
	})
})
