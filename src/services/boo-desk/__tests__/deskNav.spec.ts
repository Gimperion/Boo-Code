import * as fs from "fs/promises"
import * as os from "os"
import * as path from "path"

import { buildNavItems, findResumePointer } from "../deskNav"

describe("buildNavItems", () => {
	let root: string

	beforeEach(async () => {
		root = await fs.mkdtemp(path.join(os.tmpdir(), "boo-desk-nav-"))
	})

	afterEach(async () => {
		await fs.rm(root, { recursive: true, force: true })
	})

	it("derives fidelity, word counts, gap counts, and note counts from workspace state", async () => {
		await fs.writeFile(path.join(root, "workspace.boo.md"), "# Workspace\n")

		await fs.mkdir(path.join(root, ".boo"), { recursive: true })
		await fs.writeFile(
			path.join(root, ".boo", "foundation.md"),
			"---\nfidelity: confirmed\n---\n# Foundation\n\nA story. [gap: what tone?]\n",
		)

		await fs.writeFile(path.join(root, "outline.md"), "# Outline\n\n[gap: act two?] [gap-waived: title?]\n")

		const shore = path.join(root, "components", "01-shore")
		await fs.mkdir(path.join(shore, "plans"), { recursive: true })
		await fs.writeFile(path.join(shore, "component.boo.md"), "---\nfidelity: draft\n---\n")
		await fs.writeFile(path.join(shore, "main.md"), "The tide came in.\n\n[gap: who watches?]\n")
		await fs.writeFile(path.join(shore, "plans", "outline.md"), "- beat one\n")
		await fs.writeFile(
			path.join(shore, "annotations.json"),
			JSON.stringify({
				version: 1,
				annotations: [
					{
						id: "a1",
						anchor: { quote: "tide", prefix: "The ", suffix: " came", offset: 4 },
						comment: "more menace",
						kind: "comment",
						status: "open",
						createdAt: "2026-07-11T00:00:00.000Z",
						updatedAt: "2026-07-11T00:00:00.000Z",
					},
					{
						id: "a2",
						anchor: { quote: "came in", prefix: "tide ", suffix: ".", offset: 9 },
						comment: "done",
						kind: "comment",
						status: "sent",
						createdAt: "2026-07-11T00:00:00.000Z",
						updatedAt: "2026-07-11T00:00:00.000Z",
					},
				],
			}),
		)

		// A component folder without a draft still appears, marked not-started.
		const court = path.join(root, "components", "02-court")
		await fs.mkdir(court, { recursive: true })
		await fs.writeFile(path.join(court, "component.boo.md"), "---\n---\n")

		const items = await buildNavItems(root)

		expect(items).toEqual([
			{
				id: path.join(".boo", "foundation.md"),
				label: "Foundation",
				kind: "foundation",
				fidelity: "confirmed",
				openGaps: 1,
				waivedGaps: 0,
				openNotes: 0,
			},
			{
				id: "outline.md",
				label: "Outline",
				kind: "outline",
				fidelity: "sketch",
				openGaps: 1,
				waivedGaps: 1,
				openNotes: 0,
			},
			{
				id: path.join("components", "01-shore", "main.md"),
				label: "01-shore",
				kind: "component",
				fidelity: "draft",
				wordCount: 7,
				openGaps: 1,
				waivedGaps: 0,
				openNotes: 1,
			},
			{
				id: path.join("components", "01-shore", "plans", "outline.md"),
				label: "Outline",
				kind: "componentOutline",
				parentId: path.join("components", "01-shore", "main.md"),
				fidelity: "sketch",
				openGaps: 0,
				waivedGaps: 0,
				openNotes: 0,
			},
			{
				id: path.join("components", "02-court", "main.md"),
				label: "02-court",
				kind: "component",
				missing: true,
			},
		])
	})

	it("orders components by the manifest's components list and appends unlisted ones", async () => {
		await fs.writeFile(
			path.join(root, "workspace.boo.md"),
			"---\ncomponents:\n  - prologue\n  - chapter-1\n---\n# Workspace\n",
		)
		for (const name of ["chapter-1", "chapter-14", "chapter-2", "prologue"]) {
			const dir = path.join(root, "components", name)
			await fs.mkdir(dir, { recursive: true })
			await fs.writeFile(path.join(dir, "component.boo.md"), "---\n---\n")
			await fs.writeFile(path.join(dir, "main.md"), "Words.\n")
		}

		const items = await buildNavItems(root)

		// Manifest order first; folders not yet listed follow in natural order.
		expect(items.map((item) => item.label)).toEqual(["prologue", "chapter-1", "chapter-2", "chapter-14"])

		// The reconciled order is persisted back into the manifest frontmatter.
		const manifest = await fs.readFile(path.join(root, "workspace.boo.md"), "utf-8")
		expect(manifest).toContain("- chapter-2")
		expect(manifest.indexOf("- chapter-2")).toBeLessThan(manifest.indexOf("- chapter-14"))
	})

	it("suppresses the component outline row once the draft's prose fidelity is polished", async () => {
		const finished = path.join(root, "components", "01-finished")
		await fs.mkdir(path.join(finished, "plans"), { recursive: true })
		await fs.writeFile(path.join(finished, "component.boo.md"), "---\nfidelity: polished\n---\n")
		await fs.writeFile(path.join(finished, "main.md"), "Done.\n")
		await fs.writeFile(path.join(finished, "plans", "outline.md"), "- beat one\n")

		const inProgress = path.join(root, "components", "02-in-progress")
		await fs.mkdir(path.join(inProgress, "plans"), { recursive: true })
		await fs.writeFile(path.join(inProgress, "component.boo.md"), "---\nfidelity: draft\n---\n")
		await fs.writeFile(path.join(inProgress, "main.md"), "Still going.\n")
		await fs.writeFile(path.join(inProgress, "plans", "outline.md"), "- beat one\n")

		const items = await buildNavItems(root)

		expect(items.map((item) => item.kind)).toEqual(["component", "component", "componentOutline"])
		expect(items.find((item) => item.id.includes("01-finished"))?.kind).toBe("component")
		expect(items.find((item) => item.kind === "componentOutline")?.parentId).toBe(
			path.join("components", "02-in-progress", "main.md"),
		)
	})

	it("returns no rows for an empty workspace", async () => {
		const items = await buildNavItems(root)
		expect(items).toEqual([])
	})
})

describe("findResumePointer", () => {
	let root: string

	beforeEach(async () => {
		root = await fs.mkdtemp(path.join(os.tmpdir(), "boo-desk-resume-"))
	})

	afterEach(async () => {
		await fs.rm(root, { recursive: true, force: true })
	})

	it("points at the component whose collaborate session notes are freshest", async () => {
		for (const name of ["01-shore", "02-court"]) {
			await fs.mkdir(path.join(root, "components", name, "plans"), { recursive: true })
		}
		const older = path.join(root, "components", "01-shore", "plans", "plan-collaborate-1.md")
		const newer = path.join(root, "components", "02-court", "plans", "plan-collaborate-3.md")
		await fs.writeFile(older, "notes\n")
		await fs.writeFile(newer, "notes\n")
		await fs.utimes(older, new Date("2026-07-01"), new Date("2026-07-01"))
		await fs.utimes(newer, new Date("2026-07-10"), new Date("2026-07-10"))

		const items = [
			{ id: path.join("components", "01-shore", "main.md"), label: "01-shore", kind: "component" as const },
			{ id: path.join("components", "02-court", "main.md"), label: "02-court", kind: "component" as const },
		]

		expect(await findResumePointer(root, items)).toEqual({
			id: path.join("components", "02-court", "main.md"),
			label: "02-court",
		})
	})

	it("is undefined when no component has session notes", async () => {
		const items = [
			{ id: path.join("components", "01-shore", "main.md"), label: "01-shore", kind: "component" as const },
		]
		expect(await findResumePointer(root, items)).toBeUndefined()
	})
})
