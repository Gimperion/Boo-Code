const { mockReadFile } = vi.hoisted(() => ({
	mockReadFile: vi.fn(),
}))

vi.mock("fs/promises", () => ({
	default: {
		readFile: mockReadFile,
	},
}))

import { readArtifactFidelity } from "../fidelity"

const MANIFEST_PATH = "/test/my-novel/components/01-the-shore/component.boo.md"

describe("readArtifactFidelity", () => {
	beforeEach(() => vi.clearAllMocks())

	it("reads a valid fidelity level from frontmatter", async () => {
		mockReadFile.mockResolvedValue(`---
title: "The Shore"
fidelity: draft
---

Component notes.
`)
		const result = await readArtifactFidelity(MANIFEST_PATH, "prose")
		expect(result).toEqual({ level: "draft", source: "frontmatter" })
	})

	it("defaults to the ladder's lowest rung when the key is absent", async () => {
		mockReadFile.mockResolvedValue(`---
title: "The Shore"
---
`)
		const result = await readArtifactFidelity(MANIFEST_PATH, "prose")
		expect(result).toEqual({ level: "scaffold", source: "default" })
	})

	it("defaults when the file does not exist", async () => {
		mockReadFile.mockRejectedValue({ code: "ENOENT" })

		const result = await readArtifactFidelity(MANIFEST_PATH, "outline")
		expect(result).toEqual({ level: "sketch", source: "default" })
	})

	it("falls back and reports an off-ladder value", async () => {
		mockReadFile.mockResolvedValue(`---
fidelity: polished
---
`)
		const result = await readArtifactFidelity(MANIFEST_PATH, "outline")
		expect(result).toEqual({ level: "sketch", source: "default", invalidValue: "polished" })
	})

	it("resolves ladders per artifact type", async () => {
		mockReadFile.mockResolvedValue(`---
fidelity: confirmed
---
`)
		const result = await readArtifactFidelity(MANIFEST_PATH, "foundation")
		expect(result).toEqual({ level: "confirmed", source: "frontmatter" })
	})
})
