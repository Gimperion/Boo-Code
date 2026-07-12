import type { DeskNavItem, DeskResumePointer } from "@roo/booDeskMessages"

/**
 * State-derived actions (vision doc §6): what the writer would do next, read
 * off the navigator's real state. Ordered by priority — the first action is
 * Home's "next move". Buttons pre-compose the concierge intent; nothing here
 * dispatches work directly.
 */
export type DeskAction =
	| { kind: "interview" }
	| { kind: "sketchStructure" }
	| { kind: "developFromNotes"; id: string; label: string; noteCount: number }
	| { kind: "resume"; id: string; label: string }
	| { kind: "sketchComponent"; id: string; label: string }

export function deriveDeskActions(items: DeskNavItem[], resume?: DeskResumePointer): DeskAction[] {
	const actions: DeskAction[] = []

	const foundation = items.find((item) => item.kind === "foundation")
	const outline = items.find((item) => item.kind === "outline")

	if (!foundation || foundation.missing) {
		actions.push({ kind: "interview" })
	} else if (!outline || outline.missing) {
		actions.push({ kind: "sketchStructure" })
	}

	const withNotes = items
		.filter((item) => item.kind === "component" && !item.missing && (item.openNotes ?? 0) > 0)
		.sort((a, b) => (b.openNotes ?? 0) - (a.openNotes ?? 0))
	for (const component of withNotes) {
		actions.push({
			kind: "developFromNotes",
			id: component.id,
			label: component.label,
			noteCount: component.openNotes ?? 0,
		})
	}

	// The resume pointer yields to a develop-from-notes action on the same
	// component — "develop it from your notes" already is the resumption.
	if (resume && !withNotes.some((component) => component.id === resume.id)) {
		actions.push({ kind: "resume", id: resume.id, label: resume.label })
	}

	for (const component of items.filter((item) => item.kind === "component" && item.missing)) {
		actions.push({ kind: "sketchComponent", id: component.id, label: component.label })
	}

	return actions
}
