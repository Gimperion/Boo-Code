import * as fs from "fs/promises"
import * as os from "os"
import * as path from "path"

import type * as vscode from "vscode"

import type { Annotation } from "../../manuscript-annotations/schema"
import type { ManuscriptHostMessage } from "../../../shared/manuscriptViewerMessages"

vi.mock("vscode", () => ({
	workspace: {
		onDidChangeTextDocument: vi.fn(() => ({ dispose: vi.fn() })),
		createFileSystemWatcher: vi.fn(() => ({
			onDidChange: vi.fn(),
			onDidCreate: vi.fn(),
			onDidDelete: vi.fn(),
			dispose: vi.fn(),
		})),
	},
	window: {
		showErrorMessage: vi.fn(),
	},
	RelativePattern: class {
		constructor(
			public base: string,
			public pattern: string,
		) {}
	},
}))

vi.mock("../reviseFlow", () => ({
	buildReviseBrief: vi.fn(async () => ({ brief: "brief text", annotationIds: ["a1"] })),
}))

import { DocumentSession } from "../DocumentSession"
import { buildReviseBrief } from "../reviseFlow"

function makeAnnotation(overrides: Partial<Annotation> = {}): Annotation {
	return {
		id: "a1",
		anchor: { quote: "tide came in", prefix: "The ", suffix: ".", offset: 4 },
		comment: "More menace here.",
		kind: "comment",
		status: "open",
		createdAt: "2026-07-11T00:00:00.000Z",
		updatedAt: "2026-07-11T00:00:00.000Z",
		...overrides,
	}
}

describe("DocumentSession", () => {
	let dir: string
	let posted: ManuscriptHostMessage[]
	let openRaw: ReturnType<typeof vi.fn>
	let composeRevise: ReturnType<typeof vi.fn>
	let session: DocumentSession

	const text = "The tide came in.\n"

	beforeEach(async () => {
		dir = await fs.mkdtemp(path.join(os.tmpdir(), "boo-doc-session-"))
		posted = []
		openRaw = vi.fn(async () => {})
		composeRevise = vi.fn(async () => {})

		const documentPath = path.join(dir, "main.md")
		await fs.writeFile(documentPath, text)

		const document = {
			uri: { fsPath: documentPath, toString: () => `file://${documentPath}` },
			getText: () => text,
		} as unknown as vscode.TextDocument

		session = new DocumentSession({
			document,
			postMessage: (message) => posted.push(message),
			openRaw,
			composeRevise,
		})
	})

	afterEach(async () => {
		session.dispose()
		await fs.rm(dir, { recursive: true, force: true })
	})

	it("posts re-anchored manuscript state on ready", async () => {
		await session.handleMessage({ type: "saveAnnotation", annotation: makeAnnotation() })
		posted = []

		await session.handleMessage({ type: "ready" })

		expect(posted).toHaveLength(1)
		const state = posted[0]
		expect(state.type).toBe("manuscriptState")
		if (state.type === "manuscriptState") {
			expect(state.text).toBe(text)
			expect(state.componentName).toBe(path.basename(dir))
			expect(state.annotations).toHaveLength(1)
			expect(state.annotations[0].resolvedOffset).toBe(4)
			expect(state.annotations[0].status).toBe("open")
		}
	})

	it("persists saved annotations to the sidecar beside the document", async () => {
		await session.handleMessage({ type: "saveAnnotation", annotation: makeAnnotation() })

		const sidecar = JSON.parse(await fs.readFile(path.join(dir, "annotations.json"), "utf-8"))
		expect(sidecar.annotations).toHaveLength(1)
		expect(sidecar.annotations[0].id).toBe("a1")
	})

	it("delegates openRaw to the host surface", async () => {
		await session.handleMessage({ type: "openRaw" })
		expect(openRaw).toHaveBeenCalledOnce()
	})

	it("composes the brief into the rail instead of dispatching a task", async () => {
		await session.handleMessage({ type: "saveAnnotation", annotation: makeAnnotation() })
		posted = []

		await session.handleMessage({ type: "revise", annotationIds: ["a1"] })

		expect(buildReviseBrief).toHaveBeenCalledOnce()
		expect(composeRevise).toHaveBeenCalledWith("brief text")
		expect(posted).toEqual([{ type: "reviseComposed" }])
	})

	it("uses the displayName override for the component header", async () => {
		const document = {
			uri: { fsPath: path.join(dir, "main.md"), toString: () => "file://x" },
			getText: () => text,
		} as unknown as vscode.TextDocument
		const named = new DocumentSession({
			document,
			postMessage: (message) => posted.push(message),
			openRaw,
			composeRevise,
			displayName: "Foundation",
		})
		posted = []
		await named.handleMessage({ type: "ready" })
		named.dispose()

		expect(posted[0].type).toBe("manuscriptState")
		if (posted[0].type === "manuscriptState") {
			expect(posted[0].componentName).toBe("Foundation")
		}
	})
})
