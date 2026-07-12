import * as fs from "fs/promises"
import * as os from "os"
import * as path from "path"

import { buildNavItems } from "../deskNav"

describe("buildNavItems", () => {
	let root: string

	beforeEach(async () => {
		root = await fs.mkdtemp(path.join(os.tmpdir(), "boo-desk-nav-"))
	})

	afterEach(async () => {
		await fs.rm(root, { recursive: true, force: true })
	})

	it("lists foundation, project outline, and component drafts in order", async () => {
		await fs.writeFile(path.join(root, "workspace.boo.md"), "# Workspace\n")
		await fs.mkdir(path.join(root, ".boo"), { recursive: true })
		await fs.writeFile(path.join(root, ".boo", "foundation.md"), "# Foundation\n")
		await fs.writeFile(path.join(root, "outline.md"), "# Outline\n")

		const shore = path.join(root, "components", "01-shore")
		await fs.mkdir(shore, { recursive: true })
		await fs.writeFile(path.join(shore, "component.boo.md"), "---\n---\n")
		await fs.writeFile(path.join(shore, "main.md"), "The tide came in.\n")

		// A component folder without a draft yet contributes no nav row.
		const court = path.join(root, "components", "02-court")
		await fs.mkdir(court, { recursive: true })
		await fs.writeFile(path.join(court, "component.boo.md"), "---\n---\n")

		const items = await buildNavItems(root)

		expect(items).toEqual([
			{ id: path.join(".boo", "foundation.md"), label: "Foundation", kind: "foundation" },
			{ id: "outline.md", label: "Outline", kind: "outline" },
			{ id: path.join("components", "01-shore", "main.md"), label: "01-shore", kind: "component" },
		])
	})

	it("omits foundation and outline rows when the files do not exist", async () => {
		const items = await buildNavItems(root)
		expect(items).toEqual([])
	})
})
