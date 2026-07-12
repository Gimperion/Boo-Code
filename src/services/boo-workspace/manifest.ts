import matter from "gray-matter"
import fs from "fs/promises"
import * as path from "path"

export type PillarOverrides = {
	meta?: string
	knowledge?: string
	components?: string
}

export type BooManifestFrontmatter = {
	title?: string
	author?: string
	genre?: string
	language?: string
	pillars?: PillarOverrides
	/** Reading order of component folder names; maintained by syncComponentOrder, hand-editable. */
	components?: string[]
}

export type BooManifest = {
	frontmatter: BooManifestFrontmatter
	aboutSection: string
	relationshipsSection: string
}

const MANIFEST_FILENAME = "workspace.boo.md"

const EMPTY_MANIFEST: BooManifest = {
	frontmatter: {},
	aboutSection: "",
	relationshipsSection: "",
}

function extractSection(body: string, heading: string): string {
	const escapedHeading = heading.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
	const match = body.match(new RegExp(`##\\s+${escapedHeading}\\s*\\n([\\s\\S]*?)(?=\\n##\\s|$)`))
	return match ? match[1].trim() : ""
}

export async function readManifest(workspaceRoot: string): Promise<BooManifest> {
	const filePath = path.join(workspaceRoot, MANIFEST_FILENAME)
	try {
		const raw = await fs.readFile(filePath, "utf-8")
		const { data: frontmatter, content: body } = matter(raw)
		return {
			frontmatter: frontmatter as BooManifestFrontmatter,
			aboutSection: extractSection(body, "About This Workspace"),
			relationshipsSection: extractSection(body, "Component Relationships"),
		}
	} catch {
		return { ...EMPTY_MANIFEST }
	}
}

/**
 * Reconcile the manifest's `components:` order list with the folders that
 * actually exist, and return the resolved reading order.
 *
 * Entries already in the list keep their position (that order is the writer's —
 * hand-edited or agent-proposed); folders not yet listed are appended in the
 * discovery order given; listed entries whose folder is gone are dropped. When
 * the reconciled list differs from what the manifest holds, it is persisted —
 * editing only the frontmatter key, leaving the rest of the file byte-for-byte
 * intact (unlike writeManifest, which only knows the two standard sections).
 *
 * A missing or unparsable manifest persists nothing and yields the discovery
 * order — ordering must never block reading a workspace.
 */
export async function syncComponentOrder(workspaceRoot: string, folderNames: string[]): Promise<string[]> {
	const filePath = path.join(workspaceRoot, MANIFEST_FILENAME)

	let parsed: matter.GrayMatterFile<string>
	try {
		parsed = matter(await fs.readFile(filePath, "utf-8"))
	} catch {
		return folderNames
	}

	const existing = Array.isArray(parsed.data?.components)
		? (parsed.data.components as unknown[]).filter((entry): entry is string => typeof entry === "string")
		: []

	const present = new Set(folderNames)
	const listed = new Set(existing)
	const merged = [...existing.filter((name) => present.has(name)), ...folderNames.filter((name) => !listed.has(name))]

	const changed = merged.length !== existing.length || merged.some((name, i) => name !== existing[i])
	if (changed) {
		const serialized = matter.stringify(parsed.content, { ...parsed.data, components: merged })
		await fs.writeFile(filePath, serialized, "utf-8")
	}

	return merged
}

export async function writeManifest(workspaceRoot: string, manifest: BooManifest): Promise<void> {
	const filePath = path.join(workspaceRoot, MANIFEST_FILENAME)
	const { frontmatter, aboutSection, relationshipsSection } = manifest

	let body = ""
	if (aboutSection) {
		body += `## About This Workspace\n\n${aboutSection}\n`
	}
	if (relationshipsSection) {
		if (body) body += "\n"
		body += `## Component Relationships\n\n${relationshipsSection}\n`
	}

	const serialized = matter.stringify(body, frontmatter)
	await fs.writeFile(filePath, serialized, "utf-8")
}
