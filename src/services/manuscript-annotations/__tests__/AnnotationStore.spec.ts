import * as fs from "fs/promises"

import { safeWriteJson } from "../../../utils/safeWriteJson"

import { AnnotationStore, getAnnotationsPathForManuscript } from "../AnnotationStore"
import type { Annotation } from "../schema"

vi.mock("fs/promises")
vi.mock("../../../utils/safeWriteJson", () => ({ safeWriteJson: vi.fn().mockResolvedValue(undefined) }))

const mockedReadFile = vi.mocked(fs.readFile)
const mockedSafeWriteJson = vi.mocked(safeWriteJson)

function makeAnnotation(id: string, status: Annotation["status"] = "open"): Annotation {
	return {
		id,
		anchor: { quote: "quote", prefix: "", suffix: "", offset: 0 },
		comment: "note",
		kind: "comment",
		status,
		createdAt: "2026-07-09T00:00:00.000Z",
		updatedAt: "2026-07-09T00:00:00.000Z",
	}
}

describe("getAnnotationsPathForManuscript", () => {
	it("derives the sidecar path next to main.md", () => {
		expect(getAnnotationsPathForManuscript("/ws/components/novel/main.md")).toBe(
			"/ws/components/novel/annotations.json",
		)
	})
})

describe("AnnotationStore", () => {
	const sidecarPath = "/ws/components/novel/annotations.json"
	let store: AnnotationStore

	beforeEach(() => {
		vi.clearAllMocks()
		store = new AnnotationStore(sidecarPath)
	})

	it("load returns an empty file when the sidecar is missing", async () => {
		mockedReadFile.mockRejectedValueOnce(Object.assign(new Error("missing"), { code: "ENOENT" }))
		expect(await store.load()).toEqual({ version: 1, annotations: [] })
	})

	it("load treats invalid JSON as empty instead of throwing", async () => {
		mockedReadFile.mockResolvedValueOnce("not json{" as any)
		expect(await store.load()).toEqual({ version: 1, annotations: [] })
	})

	it("upsert adds new and replaces existing annotations via safeWriteJson", async () => {
		const existing = makeAnnotation("a1")
		mockedReadFile.mockResolvedValue(JSON.stringify({ version: 1, annotations: [existing] }) as any)

		await store.upsert({ ...existing, comment: "updated" })
		expect(mockedSafeWriteJson).toHaveBeenCalledWith(sidecarPath, {
			version: 1,
			annotations: [expect.objectContaining({ id: "a1", comment: "updated" })],
		})

		const added = await store.upsert(makeAnnotation("a2"))
		expect(added.annotations.map((a) => a.id)).toEqual(["a1", "a2"])
	})

	it("markSent flags only the given ids and records the task id", async () => {
		mockedReadFile.mockResolvedValue(
			JSON.stringify({ version: 1, annotations: [makeAnnotation("a1"), makeAnnotation("a2")] }) as any,
		)

		const file = await store.markSent(["a1"], "task-42")

		const byId = Object.fromEntries(file.annotations.map((a) => [a.id, a]))
		expect(byId.a1.status).toBe("sent")
		expect(byId.a1.sentTaskId).toBe("task-42")
		expect(byId.a2.status).toBe("open")
		expect(mockedSafeWriteJson).toHaveBeenCalledWith(sidecarPath, file)
	})

	it("clearSent removes only sent annotations", async () => {
		mockedReadFile.mockResolvedValue(
			JSON.stringify({ version: 1, annotations: [makeAnnotation("a1", "sent"), makeAnnotation("a2")] }) as any,
		)

		const file = await store.clearSent()
		expect(file.annotations.map((a) => a.id)).toEqual(["a2"])
	})
})
