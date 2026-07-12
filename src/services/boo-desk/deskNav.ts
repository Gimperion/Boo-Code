import * as path from "path"

import fs from "fs/promises"
import matter from "gray-matter"

import { type ArtifactType, GAP_MARKER_PATTERN, WAIVED_GAP_MARKER_PATTERN } from "@roo-code/types"

import { fileExistsAtPath } from "../../utils/fs"
import type { DeskNavItem, DeskResumePointer } from "../../shared/booDeskMessages"
import {
	discoverComponents,
	readArtifactFidelity,
	readManifest,
	resolvePillars,
	syncComponentOrder,
} from "../boo-workspace"
import { AnnotationStore, getAnnotationsPathForManuscript } from "../manuscript-annotations/AnnotationStore"

const COMPONENT_OUTLINE = path.join("plans", "outline.md")

type ArtifactStats = {
	wordCount: number
	openGaps: number
	waivedGaps: number
}

/** Word and gap counts over the artifact's body (frontmatter excluded). */
async function readArtifactStats(filePath: string): Promise<ArtifactStats | undefined> {
	let raw: string
	try {
		raw = await fs.readFile(filePath, "utf-8")
	} catch {
		return undefined
	}

	let content = raw
	try {
		content = matter(raw).content
	} catch {
		// Malformed frontmatter — count over the raw text rather than fail the nav.
	}

	return {
		wordCount: content.split(/\s+/).filter(Boolean).length,
		openGaps: countMatches(content, GAP_MARKER_PATTERN),
		waivedGaps: countMatches(content, WAIVED_GAP_MARKER_PATTERN),
	}
}

function countMatches(text: string, pattern: string): number {
	return text.match(new RegExp(pattern, "g"))?.length ?? 0
}

async function countOpenNotes(artifactPath: string): Promise<number> {
	const store = new AnnotationStore(getAnnotationsPathForManuscript(artifactPath))
	const file = await store.load()
	return file.annotations.filter((annotation) => annotation.status === "open").length
}

/**
 * One navigable artifact row, with the state Project Home was designed to show
 * (vision doc §6): fidelity, word count, open gaps, unresolved notes.
 * `fidelityCarrier` is where the `fidelity:` frontmatter lives — the artifact
 * itself for outlines and the foundation, `component.boo.md` for prose.
 */
async function buildItem(
	workspaceRoot: string,
	artifactPath: string,
	base: Pick<DeskNavItem, "label" | "kind" | "parentId">,
	artifact: ArtifactType,
	fidelityCarrier: string = artifactPath,
): Promise<DeskNavItem> {
	const id = path.relative(workspaceRoot, artifactPath)
	const stats = await readArtifactStats(artifactPath)
	if (!stats) {
		return { id, ...base, missing: true }
	}

	const fidelity = await readArtifactFidelity(fidelityCarrier, artifact)
	return {
		id,
		...base,
		fidelity: fidelity.level,
		...(artifact === "prose" ? { wordCount: stats.wordCount } : {}),
		openGaps: stats.openGaps,
		waivedGaps: stats.waivedGaps,
		openNotes: await countOpenNotes(artifactPath),
	}
}

/**
 * The navigator's rows, derived from real workspace state: foundation, project
 * outline, then each component (draft plus its plans/outline.md when present).
 * Components without a draft still appear, marked `missing` — the navigator is
 * the project's shape, including the parts not started yet.
 */
export async function buildNavItems(workspaceRoot: string): Promise<DeskNavItem[]> {
	const manifest = await readManifest(workspaceRoot)
	const pillars = resolvePillars(workspaceRoot, manifest)
	const items: DeskNavItem[] = []

	const foundationPath = path.join(pillars.meta, "foundation.md")
	if (await fileExistsAtPath(foundationPath)) {
		items.push(
			await buildItem(workspaceRoot, foundationPath, { label: "Foundation", kind: "foundation" }, "foundation"),
		)
	}

	const outlinePath = path.join(workspaceRoot, "outline.md")
	if (await fileExistsAtPath(outlinePath)) {
		items.push(await buildItem(workspaceRoot, outlinePath, { label: "Outline", kind: "outline" }, "outline"))
	}

	// Components render in the manifest's `components:` reading order; the sync
	// also persists that list so the writer (or an agent) can reorder it.
	const discovered = await discoverComponents(pillars.components)
	const byName = new Map(discovered.map((component) => [component.folderName, component]))
	const order = await syncComponentOrder(
		workspaceRoot,
		discovered.map((component) => component.folderName),
	)

	for (const name of order) {
		const component = byName.get(name)
		if (!component) {
			continue
		}
		const mainPath = path.join(component.folderPath, "main.md")
		const draft = await buildItem(
			workspaceRoot,
			mainPath,
			{ label: component.folderName, kind: "component" },
			"prose",
			component.manifestPath,
		)
		items.push(draft)

		// Once the prose is polished, the outline has served its purpose — hide
		// it from the navigator rather than let a finished component keep
		// pointing back at scaffolding.
		const outlineChildPath = path.join(component.folderPath, COMPONENT_OUTLINE)
		if (draft.fidelity !== "polished" && (await fileExistsAtPath(outlineChildPath))) {
			items.push(
				await buildItem(
					workspaceRoot,
					outlineChildPath,
					{ label: "Outline", kind: "componentOutline", parentId: draft.id },
					"outline",
				),
			)
		}
	}

	return items
}

/**
 * "Next move" resume pointer (vision doc §6): the component whose concierge
 * session notes (`plans/plan-collaborate-<N>.md`) were modified most recently.
 * Undefined when no component has session notes yet.
 */
export async function findResumePointer(
	workspaceRoot: string,
	items: DeskNavItem[],
): Promise<DeskResumePointer | undefined> {
	let latest: { pointer: DeskResumePointer; mtimeMs: number } | undefined

	for (const item of items) {
		if (item.kind !== "component") {
			continue
		}
		const plansDir = path.join(workspaceRoot, path.dirname(item.id), "plans")

		let entries: string[]
		try {
			entries = await fs.readdir(plansDir)
		} catch {
			continue
		}

		for (const entry of entries) {
			if (!/^plan-collaborate-.*\.md$/.test(entry)) {
				continue
			}
			try {
				const stat = await fs.stat(path.join(plansDir, entry))
				if (!latest || stat.mtimeMs > latest.mtimeMs) {
					latest = { pointer: { id: item.id, label: item.label }, mtimeMs: stat.mtimeMs }
				}
			} catch {
				// Raced with a delete — skip.
			}
		}
	}

	return latest?.pointer
}
