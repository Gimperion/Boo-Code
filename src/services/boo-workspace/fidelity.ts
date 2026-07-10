import matter from "gray-matter"
import fs from "fs/promises"

import { type ArtifactType, defaultFidelity, isFidelityLevel } from "@roo-code/types"

export type ArtifactFidelity = {
	/** The resolved fidelity level (always a valid rung of the artifact's ladder). */
	level: string
	/** Where the level came from: the file's frontmatter, or the ladder default. */
	source: "frontmatter" | "default"
	/** Set when frontmatter carried a `fidelity:` value that isn't on the ladder. */
	invalidValue?: string
}

/**
 * Read an artifact's fidelity level from its frontmatter `fidelity:` key.
 *
 * For prose the carrier file is the component's `component.boo.md`; outlines
 * and the foundation carry the key in their own frontmatter. A missing file,
 * missing key, or off-ladder value resolves to the ladder's lowest rung —
 * fidelity must never block reading a workspace.
 */
export async function readArtifactFidelity(filePath: string, artifact: ArtifactType): Promise<ArtifactFidelity> {
	let raw: string
	try {
		raw = await fs.readFile(filePath, "utf-8")
	} catch {
		return { level: defaultFidelity(artifact), source: "default" }
	}

	let fidelity: unknown
	try {
		fidelity = matter(raw).data?.fidelity
	} catch {
		return { level: defaultFidelity(artifact), source: "default" }
	}

	if (typeof fidelity !== "string" || !fidelity.trim()) {
		return { level: defaultFidelity(artifact), source: "default" }
	}

	const value = fidelity.trim()
	if (!isFidelityLevel(artifact, value)) {
		return { level: defaultFidelity(artifact), source: "default", invalidValue: value }
	}

	return { level: value, source: "frontmatter" }
}
