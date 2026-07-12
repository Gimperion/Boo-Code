import * as path from "path"

import { fileExistsAtPath } from "../../utils/fs"
import type { DeskNavItem } from "../../shared/booDeskMessages"
import { discoverComponents, readManifest, resolvePillars } from "../boo-workspace"

/**
 * Phase A navigation: the fixed workspace shape (foundation, project outline,
 * component drafts). Fidelity badges, gap counts, and note counts arrive in
 * Phase B.
 */
export async function buildNavItems(workspaceRoot: string): Promise<DeskNavItem[]> {
	const manifest = await readManifest(workspaceRoot)
	const pillars = resolvePillars(workspaceRoot, manifest)
	const items: DeskNavItem[] = []

	const foundationPath = path.join(pillars.meta, "foundation.md")
	if (await fileExistsAtPath(foundationPath)) {
		items.push({ id: path.relative(workspaceRoot, foundationPath), label: "Foundation", kind: "foundation" })
	}

	const outlinePath = path.join(workspaceRoot, "outline.md")
	if (await fileExistsAtPath(outlinePath)) {
		items.push({ id: "outline.md", label: "Outline", kind: "outline" })
	}

	for (const component of await discoverComponents(pillars.components)) {
		const mainPath = path.join(component.folderPath, "main.md")
		if (await fileExistsAtPath(mainPath)) {
			items.push({
				id: path.relative(workspaceRoot, mainPath),
				label: component.folderName,
				kind: "component",
			})
		}
	}

	return items
}
