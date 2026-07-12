import * as path from "path"

const { mockReadFile, mockWriteFile } = vi.hoisted(() => ({
	mockReadFile: vi.fn(),
	mockWriteFile: vi.fn(),
}))

vi.mock("fs/promises", () => ({
	default: {
		readFile: mockReadFile,
		writeFile: mockWriteFile,
	},
}))

import { readManifest, writeManifest, syncComponentOrder } from "../manifest"
import type { BooManifest } from "../manifest"

const WORKSPACE_ROOT = "/test/my-novel"
const MANIFEST_PATH = path.join(WORKSPACE_ROOT, "workspace.boo.md")

describe("readManifest", () => {
	beforeEach(() => vi.clearAllMocks())

	it("parses frontmatter and body sections", async () => {
		mockReadFile.mockResolvedValue(`---
title: "My Novel"
author: "Tom Shen"
genre: "Literary Fiction"
---

## About This Workspace

A story about things.

## Component Relationships

Chapter one is first.
`)
		const result = await readManifest(WORKSPACE_ROOT)
		expect(result.frontmatter.title).toBe("My Novel")
		expect(result.frontmatter.author).toBe("Tom Shen")
		expect(result.aboutSection).toContain("A story about things.")
		expect(result.relationshipsSection).toContain("Chapter one is first.")
	})

	it("returns defaults when file has no frontmatter", async () => {
		mockReadFile.mockResolvedValue("## About This Workspace\n\nSomething.\n")
		const result = await readManifest(WORKSPACE_ROOT)
		expect(result.frontmatter).toEqual({})
		expect(result.aboutSection).toContain("Something.")
	})

	it("returns empty sections when headings are absent", async () => {
		mockReadFile.mockResolvedValue("---\ntitle: Test\n---\n\nSome prose with no headings.\n")
		const result = await readManifest(WORKSPACE_ROOT)
		expect(result.aboutSection).toBe("")
		expect(result.relationshipsSection).toBe("")
	})

	it("returns partial data with defaults on parse failure and does not throw", async () => {
		mockReadFile.mockRejectedValue(Object.assign(new Error("ENOENT"), { code: "ENOENT" }))
		const result = await readManifest(WORKSPACE_ROOT)
		expect(result.frontmatter).toEqual({})
		expect(result.aboutSection).toBe("")
		expect(result.relationshipsSection).toBe("")
	})
})

describe("writeManifest", () => {
	beforeEach(() => vi.clearAllMocks())

	it("serializes frontmatter and body sections to disk", async () => {
		mockWriteFile.mockResolvedValue(undefined)
		const manifest: BooManifest = {
			frontmatter: { title: "My Novel", author: "Tom Shen" },
			aboutSection: "A great story.",
			relationshipsSection: "Chapter one sets the stage.",
		}
		await writeManifest(WORKSPACE_ROOT, manifest)
		expect(mockWriteFile).toHaveBeenCalledOnce()
		const [writtenPath, writtenContent] = mockWriteFile.mock.calls[0]
		expect(writtenPath).toBe(MANIFEST_PATH)
		expect(writtenContent).toContain("title: My Novel")
		expect(writtenContent).toContain("## About This Workspace")
		expect(writtenContent).toContain("A great story.")
		expect(writtenContent).toContain("## Component Relationships")
		expect(writtenContent).toContain("Chapter one sets the stage.")
	})

	it("omits empty sections from output", async () => {
		mockWriteFile.mockResolvedValue(undefined)
		const manifest: BooManifest = {
			frontmatter: { title: "My Novel" },
			aboutSection: "",
			relationshipsSection: "",
		}
		await writeManifest(WORKSPACE_ROOT, manifest)
		const [, writtenContent] = mockWriteFile.mock.calls[0]
		expect(writtenContent).not.toContain("## About This Workspace")
		expect(writtenContent).not.toContain("## Component Relationships")
	})
})

describe("syncComponentOrder", () => {
	beforeEach(() => vi.clearAllMocks())

	it("writes the discovery order into a manifest without a components list", async () => {
		mockReadFile.mockResolvedValue("---\ntitle: My Novel\n---\n\n## About This Workspace\n\nA story.\n")
		mockWriteFile.mockResolvedValue(undefined)

		const order = await syncComponentOrder(WORKSPACE_ROOT, ["prologue", "chapter-1", "chapter-2"])

		expect(order).toEqual(["prologue", "chapter-1", "chapter-2"])
		expect(mockWriteFile).toHaveBeenCalledOnce()
		const [writtenPath, writtenContent] = mockWriteFile.mock.calls[0]
		expect(writtenPath).toBe(MANIFEST_PATH)
		expect(writtenContent).toContain("components:")
		expect(writtenContent).toContain("- prologue")
		expect(writtenContent).toContain("title: My Novel")
		expect(writtenContent).toContain("A story.")
	})

	it("keeps the manifest's order, appends new folders, and drops missing ones", async () => {
		mockReadFile.mockResolvedValue(
			"---\ntitle: My Novel\ncomponents:\n  - prologue\n  - chapter-1\n  - deleted-chapter\n---\nBody.\n",
		)
		mockWriteFile.mockResolvedValue(undefined)

		const order = await syncComponentOrder(WORKSPACE_ROOT, ["chapter-1", "chapter-2", "prologue"])

		expect(order).toEqual(["prologue", "chapter-1", "chapter-2"])
		expect(mockWriteFile).toHaveBeenCalledOnce()
	})

	it("does not rewrite the manifest when the list already matches", async () => {
		mockReadFile.mockResolvedValue("---\ncomponents:\n  - chapter-1\n  - chapter-2\n---\nBody.\n")

		const order = await syncComponentOrder(WORKSPACE_ROOT, ["chapter-1", "chapter-2"])

		expect(order).toEqual(["chapter-1", "chapter-2"])
		expect(mockWriteFile).not.toHaveBeenCalled()
	})

	it("preserves body sections writeManifest does not know about", async () => {
		mockReadFile.mockResolvedValue("---\ntitle: T\n---\n\n## Custom Notes\n\nDo not lose this.\n")
		mockWriteFile.mockResolvedValue(undefined)

		await syncComponentOrder(WORKSPACE_ROOT, ["chapter-1"])

		const [, writtenContent] = mockWriteFile.mock.calls[0]
		expect(writtenContent).toContain("## Custom Notes")
		expect(writtenContent).toContain("Do not lose this.")
	})

	it("returns the discovery order without writing when the manifest is missing", async () => {
		mockReadFile.mockRejectedValue(Object.assign(new Error("ENOENT"), { code: "ENOENT" }))

		const order = await syncComponentOrder(WORKSPACE_ROOT, ["chapter-1"])

		expect(order).toEqual(["chapter-1"])
		expect(mockWriteFile).not.toHaveBeenCalled()
	})
})
