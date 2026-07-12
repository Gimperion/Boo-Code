import { z } from "zod"

/**
 * Fidelity: every renderable writing artifact carries an explicit resolution
 * level, and agents are contractually bound to it (see
 * planning/2026-07-10-user-experience-vision.md §3). This module is the shared
 * source of truth for the ladders — the prompt layer renders the contract from
 * it, the workspace layer validates frontmatter against it, and the webview
 * will display it.
 */

/**
 * ArtifactType
 *
 * Which fidelity ladder applies to the artifact a mode produces. Declared per
 * agent in `.boo/agents.yaml`; modes without one (e.g. knowledge-lookup,
 * update) get no fidelity contract.
 */

export const artifactTypes = ["prose", "outline", "foundation"] as const

export const artifactTypeSchema = z.enum(artifactTypes)

export type ArtifactType = z.infer<typeof artifactTypeSchema>

/**
 * FidelityLevel
 */

export type FidelityLevel = {
	slug: string
	/** What this level contains — rendered into the fidelity contract. */
	definition: string
	/** What this level deliberately omits; producing it is a defect. */
	omits?: string
}

export const FIDELITY_LADDERS: Record<ArtifactType, readonly [FidelityLevel, ...FidelityLevel[]]> = {
	prose: [
		{
			slug: "scaffold",
			definition:
				"Gestural prose: the movement of the scene, key images, a line of dialogue only where one matters, connective summary elsewhere. Stay under roughly 250 words per beat.",
			omits: "Full continuous prose, sensory texture, extended dialogue, rhythm work.",
		},
		{
			slug: "draft",
			definition: "Full continuous prose, lean. Reads start to finish; every beat rendered, nothing decorated.",
			omits: "Polish-level texture and rhythm work.",
		},
		{
			slug: "polished",
			definition: "Refined language, sensory texture, rhythm work. The finished painting.",
		},
	],
	outline: [
		{
			slug: "sketch",
			definition: "Sections or beats with a label and at most one to two sentences each.",
			omits: "Character detail, scene texture, beat functions, and any specifics not already established.",
		},
		{
			slug: "developed",
			definition:
				"Each beat carries its function (setup, turn, resolution, transition), continuity dependencies, and relative weight.",
			omits: "Prose, dialogue, and descriptive detail.",
		},
		{
			slug: "confirmed",
			definition: "The writer has explicitly approved the structure as the drafting contract.",
		},
	],
	foundation: [
		{
			slug: "drafted",
			definition: "Form, intent, tone, and rough subject captured; awaiting the writer's review.",
			omits: "Characters, plot specifics, and world detail — those belong to canon and outlines.",
		},
		{
			slug: "confirmed",
			definition: "The writer has explicitly approved the foundation.",
		},
	],
}

/** The lowest rung of the ladder — assumed when frontmatter carries no `fidelity:` key. */
export function defaultFidelity(artifact: ArtifactType): string {
	return FIDELITY_LADDERS[artifact][0].slug
}

export function isFidelityLevel(artifact: ArtifactType, value: string): boolean {
	return FIDELITY_LADDERS[artifact].some((level) => level.slug === value)
}

/**
 * Gap markers: the inline, greppable convention for "the work needs this but
 * nobody has established it" — the agents' legitimate alternative to inventing
 * filler. Ripgrep-able the same way knowledge tags are.
 */

export const GAP_MARKER_PREFIX = "[gap:"

/** Source pattern for locating gap markers (used with ripgrep and RegExp alike). */
export const GAP_MARKER_PATTERN = "\\[gap:\\s*([^\\]]+)\\]"

/**
 * A gap the writer explicitly declined to answer ("leave it — I'll decide
 * later"). Waived gaps no longer gate fidelity raises; the ledger shows them
 * separately. The prefix is deliberately disjoint from `[gap:` so the two are
 * never confused by a grep.
 */

export const WAIVED_GAP_MARKER_PREFIX = "[gap-waived:"

export const WAIVED_GAP_MARKER_PATTERN = "\\[gap-waived:\\s*([^\\]]+)\\]"
