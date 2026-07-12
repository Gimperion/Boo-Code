import type { DeskNavItem } from "@roo/booDeskMessages"

import { deriveDeskActions } from "../deriveActions"

const foundation: DeskNavItem = {
	id: ".boo/foundation.md",
	label: "Foundation",
	kind: "foundation",
	fidelity: "drafted",
	openGaps: 0,
	waivedGaps: 0,
	openNotes: 0,
}

const outline: DeskNavItem = {
	id: "outline.md",
	label: "Outline",
	kind: "outline",
	fidelity: "sketch",
	openGaps: 0,
	waivedGaps: 0,
	openNotes: 0,
}

function component(name: string, overrides: Partial<DeskNavItem> = {}): DeskNavItem {
	return {
		id: `components/${name}/main.md`,
		label: name,
		kind: "component",
		fidelity: "scaffold",
		wordCount: 100,
		openGaps: 0,
		waivedGaps: 0,
		openNotes: 0,
		...overrides,
	}
}

describe("deriveDeskActions", () => {
	it("leads with the interview when there is no foundation", () => {
		expect(deriveDeskActions([])).toEqual([{ kind: "interview" }])
	})

	it("suggests sketching the structure when the foundation exists but no outline does", () => {
		expect(deriveDeskActions([foundation])).toEqual([{ kind: "sketchStructure" }])
	})

	it("ranks develop-from-notes by open note count, then not-started sketches", () => {
		const items = [
			foundation,
			outline,
			component("01-shore", { openNotes: 2 }),
			component("02-court", { openNotes: 5 }),
			component("03-crossing", { missing: true, fidelity: undefined, wordCount: undefined }),
		]
		expect(deriveDeskActions(items)).toEqual([
			{ kind: "developFromNotes", id: "components/02-court/main.md", label: "02-court", noteCount: 5 },
			{ kind: "developFromNotes", id: "components/01-shore/main.md", label: "01-shore", noteCount: 2 },
			{ kind: "sketchComponent", id: "components/03-crossing/main.md", label: "03-crossing" },
		])
	})

	it("offers the resume pointer unless a develop action already covers that component", () => {
		const items = [foundation, outline, component("01-shore", { openNotes: 3 })]
		const resume = { id: "components/01-shore/main.md", label: "01-shore" }
		expect(deriveDeskActions(items, resume)).toEqual([
			{ kind: "developFromNotes", id: "components/01-shore/main.md", label: "01-shore", noteCount: 3 },
		])

		const elsewhere = { id: "components/02-court/main.md", label: "02-court" }
		expect(deriveDeskActions(items, elsewhere)).toEqual([
			{ kind: "developFromNotes", id: "components/01-shore/main.md", label: "01-shore", noteCount: 3 },
			{ kind: "resume", id: "components/02-court/main.md", label: "02-court" },
		])
	})
})
